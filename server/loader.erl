%% Loads the application's entities (application/application.entities,
%% Lisp) into the core when the backend starts, and compiles the code they
%% hold into one module, `app`:
%%
%%   - the file's Application is written into the core on every start, as
%%     the installer, in one transaction: a name is created once and a
%%     relation written only when it changes, so loading the same file
%%     again changes nothing; the rest of the file (the Global Business
%%     and its administrator) only into a new database;
%%   - every Function (Application/Functions/NAME, its (Do . (lambda ARGS
%%     BODY ...))) becomes (defun NAME ARGS BODY ...);
%%   - every Call (Application/Calls/NAME, its Do) becomes
%%     (defun |call NAME| (session lines . ARGS) BODY ...): the call's
%%     positional values are its lambda's arguments, and `session` (a map
%%     of user, business, ledger and token) and `lines` (the request's
%%     further lines, each a list of texts) are in scope. A call with
%%     (Open . yes) needs no session.
%%
%% The file is read by the generator's own reader ('app-entities'). Each
%% call's arity and whether it is open are kept in persistent_term `calls`.
%% Documented in docs/pm-core-middleware.md, "The backend".
-module(loader).

-export([load/2, check/1]).

load(Core, File) ->
    Store = 'app-entities':read(File),
    {Micro, ok} = timer:tc(fun() -> core:transaction(Core, fun() -> install(Core, Store) end) end),
    io:format("Loaded ~s into the core in ~p ms.~n", [File, Micro div 1000]),
    compile(Store).

%% Compiles the file's code without loading anything: `ok`, or the errors.
check(File) -> compile('app-entities':read(File)).

%% --- the entities into the core --------------------------------------------------

install(Core, Store) ->
    I = core:installer(Core),
    [Root] = children(Store, null),
    {_, _, RootName} = node(Store, Root),
    CoreRoot = id(core:create(I, RootName, undefined)),
    put(deferred, []),
    Ids = lists:foldl(
        fun(Branch, Acc) ->
            {_, _, Name} = node(Store, Branch),
            case {Name, core:child(Core, CoreRoot, Name)} of
                {<<"Application">>, _} -> copy(I, Store, Branch, CoreRoot, Acc);
                {_, undefined} -> copy(I, Store, Branch, CoreRoot, Acc);
                {_, #{id := There}} -> Acc#{Branch => There}
            end
        end, #{Root => CoreRoot}, children(Store, Root)),
    [core:relate(I, Parent, Name, maps:get(Target, Ids)) || {Parent, Name, Target} <- lists:reverse(erase(deferred))],
    ok.

%% Copies entity Id of the file under the core's entity Parent; returns the
%% map of the file's ids to the core's. A relation to a value of its own is
%% written at once; one to another entity once every entity is there.
copy(I, Store, Id, Parent, Ids) ->
    {_, Pointer, Name} = node(Store, Id),
    {Made, Skip} =
        case Pointer of
            null -> {id(core:create(I, Name, Parent)), none};
            _ ->
                case {node(Store, Pointer), children(Store, Pointer)} of
                    {{Id, null, Value}, []} ->
                        core:relate(I, Parent, Name, Value),
                        {id(core:child(I, Parent, Name)), Pointer};
                    _ ->
                        put(deferred, [{Parent, Name, Pointer} | get(deferred)]),
                        {id(core:create(I, Name, Parent)), none}
                end
        end,
    lists:foldl(fun(K, Acc) when K =:= Skip -> Acc;
                   (K, Acc) -> copy(I, Store, K, Made, Acc)
                end, Ids#{Id => Made}, children(Store, Id)).

node(Store, Id) -> maps:get(Id, maps:get(nodes, Store)).
children(Store, Id) -> maps:get(Id, maps:get(children, Store), []).
id(#{id := Id}) -> Id.

%% --- the code into the module `app` -------------------------------------------------

compile(Store) ->
    App = 'app-entities':path(Store, [<<"Root">>, <<"Application">>]),
    Functions = coded(Store, App, <<"Functions">>),
    Calls = coded(Store, App, <<"Calls">>),
    Defs = [[defun, binary_to_atom(Name), Args | Body] || {Name, {Args, Body}, _} <- Functions]
        ++ [[defun, binary_to_atom(<<"call ", Name/binary>>), [session, lines | Args] | Body] || {Name, {Args, Body}, _} <- Calls],
    case lfe_comp:forms([[defmodule, app, [export, all]] | Defs], [binary, return]) of
        {ok, [{ok, app, Bin, _}], _} ->
            {module, app} = code:load_binary(app, "app.lfe", Bin),
            missing(Bin),
            persistent_term:put(calls, maps:from_list(
                [{Name, {length(Args), Open}} || {Name, {Args, _}, Open} <- Calls])),
            io:format("Compiled ~p functions and ~p calls.~n", [length(Functions), length(Calls)]),
            ok;
        Failed ->
            io:format("The entities' code does not compile:~n~p~n", [Failed]),
            erlang:error(code_does_not_compile)
    end.

%% Says which functions of other modules the code calls that do not exist.
missing(Bin) ->
    {ok, {app, [{imports, Imports}]}} = beam_lib:chunks(Bin, [imports]),
    [io:format("The entities' code calls ~p:~p/~p, which does not exist.~n", [M, F, A])
     || {M, F, A} <- Imports, M =/= erlang, code:ensure_loaded(M) =:= {module, M} orelse true,
        not erlang:function_exported(M, F, A)],
    ok.

%% The entities under Application/BRANCH holding code: {Name, {Args, Body}, Open}.
coded(Store, App, Branch) ->
    case 'app-entities':child(Store, App, Branch) of
        undefined -> [];
        B -> [{'app-entities':name(Store, E), read(Store, E), 'app-entities':value(Store, E, <<"Open">>) =:= <<"yes">>}
              || E <- children(Store, B), 'app-entities':value(Store, E, <<"Do">>) =/= undefined]
    end.

read(Store, E) ->
    Text = 'app-entities':value(Store, E, <<"Do">>),
    case lfe_io:read_string(unicode:characters_to_list(Text)) of
        {ok, [[lambda, Args | Body]]} when is_list(Args) -> {Args, Body};
        Other -> erlang:error({not_a_lambda, 'app-entities':name(Store, E), Other})
    end.
