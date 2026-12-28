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
%% It is the one wire format: the running version too is a call
%% (getHealth, version/0).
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

-export([main/0, start/3, version/0, remembered/2, put_session/2, drop_session/1, drop_user_sessions/1, core/0, field/1,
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
    reads = ets:new(reads, [named_table, public, set]),
    {ok, Listen} = gen_tcp:listen(Port, [binary, {packet, http_bin}, {active, false}, {reuseaddr, true}, {nodelay, true}, {backlog, 128}]),
    register(calls, spawn(fun serial/0)),
    spawn(fun() -> daily(undefined) end),
    spawn(fun() -> accept(Listen) end),
    ok.

%% What falls due each day is posted by the system, not by whoever reads
%% next (D-8): postAllDue, with no session (only the server may make it),
%% when the server starts and again on each new day (UTC), checked each
%% hour; one at a time with the users' calls. A ledger that fails is
%% logged and left for the next day; the others are posted.
daily(Done) ->
    %% The day as core:today/0 reckons it (UTC), so what falls due on a
    %% day is posted as that day begins there.
    {Today, _} = calendar:universal_time(),
    case Today of
        Done -> ok;
        _ -> case one_at_a_time(fun() -> run(<<"postAllDue">>, 0, undefined, [], []) end) of
                 {200, Reply} ->
                     %% The ledgers whose posting failed, each its own line under the header.
                     case binary:split(iolist_to_binary(Reply), <<"\n">>, [global, trim]) of
                         [_, _ | Failed] when Failed =/= [] -> io:format("postAllDue: these ledgers failed and wait for the next day:~n~s~n", [lists:join("\n", Failed)]);
                         _ -> ok
                     end;
                 {Status, Reply} -> io:format("postAllDue failed (~p): ~s~n", [Status, iolist_to_binary(Reply)])
             end
    end,
    receive after 3600000 -> daily(Today) end.

%% Calls run one at a time, in this process: the core is one SQLite
%% connection, and two calls' transactions must not interleave.
serial() ->
    receive {run, From, Fun} -> From ! {ran, self(), Fun()} end,
    serial().

one_at_a_time(Fun) ->
    calls ! {run, self(), Fun},
    receive {ran, _, Result} -> Result end.

core() -> persistent_term:get(core).

%% A read kept until anything is written: Fun's result for Key, read again
%% only when the core's stamp has moved on (a whole tree read by a page
%% several times over, say).
remembered(Key, Fun) ->
    Stamp = core:stamp(core()),
    case ets:lookup(reads, Key) of
        [{_, Stamp, Value}] -> Value;
        _ -> Value = Fun(), ets:insert(reads, {Key, Stamp, Value}), Value
    end.

put_session(Token, Session) -> ets:insert(sessions, {Token, Session}), ok.
drop_session(Token) -> ets:delete(sessions, Token), ok.

%% Every session of a user ends (the user made inactive).
drop_user_sessions(User) ->
    [ets:delete(sessions, T) || {T, #{user := U}} <- ets:tab2list(sessions), U =:= User],
    ok.

%% --- recording a user's steps ------------------------------------------------------
%% While a user records, every call of theirs that succeeds and changes
%% something (the core's stamp moved on, or their session changed) is
%% written to RECORDING_DIR/<user>.recording as a step the step runner
%% replays: a comment naming the time and where it came from (the screen
%% a page sent as X-Screen-Name, else the API), then "Call", the call's
%% name and values, and a "Line" row for each of its lines. A recording
%% starts with the session's business and ledger, unless that is the
%% Global Business, where every sign-in starts (docs/pm-debugging.md,
%% "Recording and replaying").

recording(User) -> ets:member(recordings, User).

recording_file(User) ->
    Dir = os:getenv("RECORDING_DIR", "."),
    ok = filelib:ensure_dir(filename:join(Dir, "x")),
    iolist_to_binary(filename:join(Dir, <<User/binary, ".recording">>)).

start_recording(#{user := User} = Session) ->
    case recording(User) of
        true -> throw({refused, <<"Recording is already active for \"", User/binary, "\".">>});
        false ->
            File = recording_file(User),
            Context = case Session of
                          #{business := <<"Global Business">>} -> [];
                          #{business := B, ledger := L} when is_binary(B), is_binary(L) -> [row([<<"Call">>, <<"switchSession">>, B, L])];
                          _ -> []
                      end,
            ok = file:write_file(File, ["# recording commenced on ", now_iso(), " by ", User, "\n" | Context], [append]),
            ets:insert(recordings, {User, File}), ok
    end.

stop_recording(User) ->
    case ets:lookup(recordings, User) of
        [] -> throw({refused, <<"No active recording for this user.">>});
        [{_, File}] ->
            ets:delete(recordings, User),
            file:write_file(File, ["# recording concluded on ", now_iso(), "\n"], [append])
    end.

%% After a call has run: writes it down if its user is recording, it
%% succeeded, and it changed the core or the session.
record_call(undefined, _, _, _, _, _, _) -> ok;
record_call(#{user := User, token := Token}, Screen, Name, Values, Lines, {Stamp, Before}, Status) ->
    case ets:lookup(recordings, User) of
        [{_, File}] when Status =:= 200, Name =/= <<"startRecording">>, Name =/= <<"stopRecording">> ->
            After = session_of(Token),
            case core:stamp(core()) =/= Stamp orelse (After =/= Before andalso After =/= undefined) of
                true ->
                    From = case Screen of undefined -> "the API"; _ -> Screen end,
                    file:write_file(File, ["# ", now_iso(), " from ", From, "\n",
                                           row([<<"Call">>, Name | Values]),
                                           [row([<<"Line">> | L]) || L <- Lines]], [append]);
                false -> ok
            end;
        _ -> ok
    end.

session_of(Token) -> case ets:lookup(sessions, Token) of [{_, S}] -> S; [] -> undefined end.

%% One step row: every value quoted, as the data files write them.
row(Values) ->
    [lists:join($,, [<<$", (binary:replace(escape(V), <<"\"">>, <<"\"\"">>, [global]))/binary, $">> || V <- Values]), $\n].

now_iso() -> calendar:system_time_to_rfc3339(erlang:system_time(second), [{offset, "Z"}]).

%% --- HTTP -------------------------------------------------------------------------
%% A plain HTTP/1.1 server on gen_tcp, a process per connection: the
%% request line and headers read as http_bin packets, the body by its
%% Content-Length; one request per connection (Connection: close).

accept(Listen) ->
    {ok, Socket} = gen_tcp:accept(Listen),
    Pid = spawn(fun() -> receive go -> serve(Socket) end end),
    ok = gen_tcp:controlling_process(Socket, Pid),
    Pid ! go,
    accept(Listen).

serve(Socket) ->
    try
        {ok, {http_request, Method, {abs_path, Path}, _}} = gen_tcp:recv(Socket, 0, 30000),
        Headers = headers(Socket, #{}),
        Length = binary_to_integer(maps:get(<<"content-length">>, Headers, <<"0">>)),
        ok = inet:setopts(Socket, [{packet, raw}]),
        Body = case Length of 0 -> <<>>; _ -> {ok, B} = gen_tcp:recv(Socket, Length, 30000), B end,
        {Status, Type, Reply} = handle(Method, Path, Headers, Body),
        gen_tcp:send(Socket, response(Status, Type, Reply))
    catch _:_ -> ok
    after gen_tcp:close(Socket)
    end.

headers(Socket, Acc) ->
    case gen_tcp:recv(Socket, 0, 30000) of
        {ok, {http_header, _, Name, _, Value}} -> headers(Socket, Acc#{string:lowercase(name(Name)) => Value});
        {ok, http_eoh} -> Acc
    end.

%% The running version, from VERSION.
version() ->
    {ok, Version} = file:read_file("VERSION"),
    string:trim(Version).

name(N) when is_atom(N) -> atom_to_binary(N);
name(N) -> N.

handle('OPTIONS', _, _, _) -> {204, "text/plain", <<>>};
handle('POST', <<"/api/call", _/binary>>, Headers, Body) ->
    Token = case maps:get(<<"authorization">>, Headers, undefined) of
                <<"Bearer ", T/binary>> -> T;
                _ -> undefined
            end,
    Screen = case maps:get(<<"x-screen-name">>, Headers, undefined) of undefined -> undefined; S -> binary_to_list(S) end,
    {Status, Reply} = call(Body, Token, Screen),
    {Status, "text/csv", Reply};
handle(_, _, _, _) -> {404, "text/plain", <<"Not found.">>}.

response(Status, Type, Body) ->
    Bin = iolist_to_binary(Body),
    [<<"HTTP/1.1 ">>, integer_to_binary(Status), <<" ">>, reason(Status), <<"\r\n">>,
     <<"Content-Type: ">>, Type, <<"\r\nContent-Length: ">>, integer_to_binary(byte_size(Bin)),
     <<"\r\nAccess-Control-Allow-Origin: *\r\n">>,
     <<"Access-Control-Allow-Headers: authorization, content-type, x-screen-name\r\n">>,
     <<"Access-Control-Allow-Methods: GET, POST, OPTIONS\r\nConnection: close\r\n\r\n">>, Bin].

reason(200) -> <<"OK">>;
reason(204) -> <<"No Content">>;
reason(400) -> <<"Bad Request">>;
reason(401) -> <<"Unauthorized">>;
reason(404) -> <<"Not Found">>;
reason(_) -> <<"Internal Server Error">>.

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
                        _ -> one_at_a_time(fun() ->
                                                   Before = {core:stamp(core()), case Session of undefined -> undefined; #{token := T} -> session_of(T) end},
                                                   {Status, _} = Result = run(Name, Arity, Session, Lines, Values),
                                                   record_call(Session, Screen, Name, Values, Lines, Before, Status),
                                                   Result
                                           end)
                    end
            end
    end.

%% Every call says it was made, first: with CALLS_LOG set, its name is
%% written to that file, a line each time (`make test` checks every call
%% is made by some test, or listed as not yet: check-calls-tested). The
%% file's folder is made when missing, and a write that fails fails the
%% call, so it cannot pass unseen (D-3, docs/pm-quality-and-change-control.md).
called(Name) ->
    case os:getenv("CALLS_LOG") of
        false -> ok;
        "" -> ok;
        File ->
            ok = filelib:ensure_dir(File),
            ok = file:write_file(File, [Name, $\n], [append])
    end.

run(Name, Arity, Session, Lines, Values) ->
    Args = lists:sublist(Values ++ lists:duplicate(Arity, <<>>), Arity),
    try called(Name), invoke(Name, [Session, Lines | Args]) of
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

%% A call that reads, its name starting get or list, changes nothing: it
%% runs as one transaction, and if the core's stamp has moved on by its end
%% it is refused, which takes back all it wrote. The reads kept by
%% remembered/2 are forgotten whenever one fails, refused or not, since a
%% stamp seen inside it may come again (D-8, docs/pm-quality-and-change-control.md).
invoke(Name, Args) ->
    Call = fun() -> apply(app, binary_to_atom(<<"call ", Name/binary>>), Args) end,
    case {reads(Name), lists:member(Name, persistent_term:get(dry_calls, []))} of
        {_, true} ->
            %% A preview: run as one transaction and always taken back.
            try core:transaction(core(), fun() -> throw({dry_run, Call()}) end)
            catch throw:{dry_run, Result} -> ets:delete_all_objects(reads), Result;
                  Class:Reason:Stack -> ets:delete_all_objects(reads), erlang:raise(Class, Reason, Stack)
            end;
        {false, _} -> Call();
        {true, _} ->
            try core:transaction(core(), fun() ->
                                                 Stamp = core:stamp(core()),
                                                 Result = Call(),
                                                 case core:stamp(core()) of
                                                     Stamp -> Result;
                                                     _ -> throw({refused, <<"A read changes nothing, but ", Name/binary,
                                                                            " would have changed the books: refused, and nothing of it kept.">>})
                                                 end
                                         end)
            catch Class:Reason:Stack -> ets:delete_all_objects(reads), erlang:raise(Class, Reason, Stack)
            end
    end.

%% A call declared `(Changes . discarded)`, a preview, runs as it would
%% and is always taken back, so it shows what it would do and keeps none.
%%
%% Whether a call only reads: its name is get or list and a capital, or
%% it is declared `(Changes . nothing)` (loader:reads_only/2).
reads(<<"get", C, _/binary>>) when C >= $A, C =< $Z -> true;
reads(<<"list", C, _/binary>>) when C >= $A, C =< $Z -> true;
reads(Name) -> lists:member(Name, persistent_term:get(read_calls, [])).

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
