%% The backend: opens the core, loads the application's entities into it
%% and compiles their code (loader.erl), then serves the frontends'
%% protocol over HTTP:
%%
%%   POST /api/call    one call: its first CSV line is the call's name and
%%                     its values, each further line a line item; the
%%                     reply is "ok,VALUE,..." (a row), "ok" then a header
%%                     and rows (a table), or "error,MESSAGE" with status
%%                     400 (refused), 401 (not signed in), 404 (not found)
%%                     or 500.
%%   GET  /api/health  {"ok":true,"appVersion":"..."} from VERSION.
%%
%% Text is plain ASCII: a character outside it is written \u{hex}, as
%% shared-fixtures/csv.ts does. Sessions (a token's user, business and
%% ledger) are kept in the ETS table `sessions`; a call's code reads its
%% own as `session` and keeps one with put_session/2.
%%
%%   PORT (3001), CORE_DB_PATH (backend/data/core.sqlite) and
%%   APPLICATION_ENTITIES (application/application.entities).
%%
%% Documented in docs/pm-core-middleware.md, "The backend".
-module(server).

-include_lib("inets/include/httpd.hrl").

-export([main/0, start/3, do/1, put_session/2, drop_session/1, drop_user_sessions/1, core/0, field/1,
         recording/1, start_recording/1, stop_recording/1]).

main() ->
    Port = list_to_integer(os:getenv("PORT", "3001")),
    Db = os:getenv("CORE_DB_PATH", "backend/data/core.sqlite"),
    Entities = os:getenv("APPLICATION_ENTITIES", "application/application.entities"),
    ok = filelib:ensure_dir(Db),
    start(Port, Db, Entities),
    io:format("Backend listening on http://localhost:~p~n", [Port]),
    receive stop -> ok end.

start(Port, Db, Entities) ->
    Core = core:open(Db),
    persistent_term:put(core, Core),
    ok = loader:load(Core, Entities),
    sessions = ets:new(sessions, [named_table, public, set]),
    recordings = ets:new(recordings, [named_table, public, set]),
    {ok, _} = application:ensure_all_started(inets),
    {ok, _} = inets:start(httpd, [{port, Port}, {server_name, "ledger"}, {server_root, "/tmp"},
                                   {document_root, "/tmp"}, {bind_address, any}, {modules, [server]}]),
    ok.

core() -> persistent_term:get(core).

put_session(Token, Session) -> ets:insert(sessions, {Token, Session}), ok.
drop_session(Token) -> ets:delete(sessions, Token), ok.

%% Every session of a user ends (the user made inactive).
drop_user_sessions(User) ->
    [ets:delete(sessions, T) || {T, #{user := U}} <- ets:tab2list(sessions), U =:= User],
    ok.

%% --- recording a user's steps ------------------------------------------------------
%% While a user records, each call made from a screen (its X-Screen-Name
%% header) is written to <user>.recording as a step: the screen's name and
%% the call's values (docs/pm-testing-e2e.md, "The Admin recording feature").

recording(User) -> ets:member(recordings, User).

start_recording(User) ->
    case recording(User) of
        true -> throw({refused, <<"Recording is already active for \"", User/binary, "\".">>});
        false ->
            File = <<User/binary, ".recording">>,
            ok = file:write_file(File, ["# recording commenced on ", now_iso(), "\n"], [append]),
            ets:insert(recordings, {User, File}), ok
    end.

stop_recording(User) ->
    case ets:lookup(recordings, User) of
        [] -> throw({refused, <<"No active recording for this user.">>});
        [{_, File}] ->
            ets:delete(recordings, User),
            file:write_file(File, ["# recording concluded on ", now_iso(), "\n"], [append])
    end.

record_step(undefined, _, _) -> ok;
record_step(_, undefined, _) -> ok;
record_step(#{user := User}, Screen, Values) ->
    case ets:lookup(recordings, User) of
        [] -> ok;
        [{_, File}] -> file:write_file(File, [lists:join($,, [field(V) || V <- [list_to_binary(Screen) | Values]]), $\n], [append])
    end.

now_iso() -> calendar:system_time_to_rfc3339(erlang:system_time(second), [{offset, "Z"}]).

%% --- HTTP -------------------------------------------------------------------------

do(#mod{method = "OPTIONS"}) -> respond(204, "text/plain", <<>>);
do(#mod{method = "GET", request_uri = "/api/health"}) ->
    {ok, Version} = file:read_file("VERSION"),
    respond(200, "application/json", [<<"{\"ok\":true,\"appVersion\":\"">>, string:trim(Version), <<"\"}">>]);
do(#mod{method = "POST", request_uri = "/api/call" ++ _, entity_body = Body, parsed_header = Headers}) ->
    Token = case proplists:get_value("authorization", Headers) of
                "Bearer " ++ T -> list_to_binary(T);
                _ -> undefined
            end,
    {Status, Reply} = call(list_to_binary(Body), Token, proplists:get_value("x-screen-name", Headers)),
    respond(Status, "text/csv", Reply);
do(_) -> respond(404, "text/plain", <<"Not found.">>).

respond(Status, Type, Body) ->
    Bin = iolist_to_binary(Body),
    Head = [{code, Status}, {content_type, Type}, {content_length, integer_to_list(byte_size(Bin))},
            {"access-control-allow-origin", "*"},
            {"access-control-allow-headers", "authorization, content-type, x-screen-name"},
            {"access-control-allow-methods", "GET, POST, OPTIONS"}],
    {proceed, [{response, {response, Head, [Bin]}}]}.

%% --- one call -------------------------------------------------------------------------

call(Body, Token, Screen) ->
    case [L || L <- binary:split(Body, <<"\n">>, [global]), L =/= <<>>] of
        [] -> failure(400, <<"Request body must be at least one CSV line: functionName,value1,value2,...">>);
        [First | More] ->
            [Name | Values] = fields(First),
            Lines = [fields(L) || L <- More],
            case maps:find(Name, persistent_term:get(calls)) of
                error -> failure(404, <<"No function named \"", Name/binary, "\".">>);
                {ok, {Arity, Open}} ->
                    Session = case Token of
                                  undefined -> undefined;
                                  _ -> case ets:lookup(sessions, Token) of [{_, S}] -> S#{token => Token}; [] -> undefined end
                              end,
                    case {Session, Open} of
                        {undefined, false} -> failure(401, <<"Not signed in.">>);
                        _ -> record_step(Session, Screen, Values), run(Name, Arity, Session, Lines, Values)
                    end
            end
    end.

run(Name, Arity, Session, Lines, Values) ->
    Args = lists:sublist(Values ++ lists:duplicate(Arity, <<>>), Arity),
    try apply(app, binary_to_atom(<<"call ", Name/binary>>), [Session, Lines | Args]) of
        {row, Row} -> {200, [<<"ok">> | [[$,, field(V)] || V <- Row]]};
        {table, Header, Rows} ->
            {200, [<<"ok\n">>, lists:join($,, [field(H) || H <- Header]), $\n,
                   [[lists:join($,, [field(V) || V <- Row]), $\n] || Row <- Rows]]};
        _ -> {200, <<"ok">>}
    catch
        throw:{refused, M} -> failure(400, M);
        throw:{not_found, M} -> failure(404, M);
        throw:{unauthorised, M} -> failure(401, M);
        Class:Reason:Stack ->
            io:format("~s failed: ~p:~p~n~p~n", [Name, Class, Reason, Stack]),
            failure(500, iolist_to_binary(io_lib:format("~p", [Reason])))
    end.

failure(Status, Message) -> {Status, [<<"error,">>, field(Message)]}.

%% --- the CSV of the protocol ---------------------------------------------------------

%% One line's fields, with \u{hex} escapes decoded, as UTF-8 binaries.
fields(Line) -> [unescape(F) || F <- split(Line, <<>>, [], false)].

split(<<>>, Cur, Acc, _) -> lists:reverse([Cur | Acc]);
split(<<$", $", Rest/binary>>, Cur, Acc, true) -> split(Rest, <<Cur/binary, $">>, Acc, true);
split(<<$", Rest/binary>>, Cur, Acc, true) -> split(Rest, Cur, Acc, false);
split(<<$", Rest/binary>>, Cur, Acc, false) -> split(Rest, Cur, Acc, true);
split(<<$,, Rest/binary>>, Cur, Acc, false) -> split(Rest, <<>>, [Cur | Acc], false);
split(<<C, Rest/binary>>, Cur, Acc, Q) -> split(Rest, <<Cur/binary, C>>, Acc, Q).

unescape(Bin) -> unicode:characters_to_binary(unescape(Bin, [])).

unescape(<<>>, Acc) -> lists:reverse(Acc);
unescape(<<"\\u{", Rest/binary>> = Bin, Acc) ->
    case binary:split(Rest, <<"}">>) of
        [Hex, After] when byte_size(Hex) > 0, byte_size(Hex) =< 6 ->
            try binary_to_integer(Hex, 16) of
                C -> unescape(After, [C | Acc])
            catch error:badarg -> <<C0, More/binary>> = Bin, unescape(More, [C0 | Acc])
            end;
        _ -> <<C0, More/binary>> = Bin, unescape(More, [C0 | Acc])
    end;
unescape(<<C/utf8, Rest/binary>>, Acc) -> unescape(Rest, [C | Acc]);
unescape(<<C, Rest/binary>>, Acc) -> unescape(Rest, [C | Acc]).

%% A value as one field: text, a number, true/false, or nothing.
field(undefined) -> <<>>;
field(null) -> <<>>;
field(true) -> <<"true">>;
field(false) -> <<"false">>;
field(V) when is_integer(V) -> integer_to_binary(V);
field(V) when is_float(V) -> float_to_binary(V, [short]);
field(V) when is_atom(V) -> field(atom_to_binary(V));
field(V) when is_list(V) -> field(unicode:characters_to_binary(V));
field(V) when is_binary(V) ->
    Escaped = escape(V),
    case binary:match(Escaped, [<<",">>, <<"\"">>, <<"\n">>]) of
        nomatch -> Escaped;
        _ -> <<$", (binary:replace(Escaped, <<"\"">>, <<"\"\"">>, [global]))/binary, $">>
    end.

escape(Bin) ->
    << <<(if C >= 32, C < 128 -> <<C>>; true -> iolist_to_binary(["\\u{", string:lowercase(integer_to_list(C, 16)), "}"]) end)/binary>>
       || C <- unicode:characters_to_list(Bin) >>.
