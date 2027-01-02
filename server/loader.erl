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
%%   - every Posting (Application/Postings/NAME, its (Do . (posting ...)))
%%     becomes (defun NAME (i fields) ...): the posting rule expanded
%%     (`posting/2`, below);
%%     only posting rules post: a function or call that posts directly is
%%     refused (`only_rules_post/1`);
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

-export([load/2, check/1, posted/1, posting/3]).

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
    %% A rule says it posted once its posting is made, not before (D-4).
    Postings = [{Name, {Args, [['let', [['posted-result', [progn | Body]]],
                                ['loader:posted', [quote, binary_to_atom(Name)]], 'posted-result']]}, X}
                || {Name, {Args, Body}, X} <- coded(Store, App, <<"Postings">>)],
    Calls = coded(Store, App, <<"Calls">>),
    only_rules_post(Functions ++ Calls),
    Defs = [[defun, binary_to_atom(Name), Args | Body] || {Name, {Args, Body}, _} <- Functions ++ Postings]
        ++ [[defun, binary_to_atom(<<"call ", Name/binary>>), [session, lines | Args] | Body] || {Name, {Args, Body}, _} <- Calls],
    case lfe_comp:forms([[defmodule, app, [export, all]] | Defs], [binary, return]) of
        {ok, [{ok, app, Bin, _}], _} ->
            {module, app} = code:load_binary(app, "app.lfe", Bin),
            missing(Bin),
            persistent_term:put(calls, maps:from_list(
                [{Name, {length(Args), Open}} || {Name, {Args, _}, Open} <- Calls])),
            %% The calls declared to only read, `(Changes . nothing)`: the
            %% server refuses one that writes, as it does a get or list (D-8).
            persistent_term:put(read_calls, changing(Store, App, <<"nothing">>)),
            %% And those whose changes are thrown away, `(Changes . discarded)`:
            %% a preview, run as it would be and nothing of it kept.
            persistent_term:put(dry_calls, changing(Store, App, <<"discarded">>)),
            io:format("Compiled ~p functions, ~p posting rules and ~p calls.~n", [length(Functions), length(Postings), length(Calls)]),
            ok;
        Failed ->
            io:format("The entities' code does not compile:~n~p~n", [Failed]),
            erlang:error(code_does_not_compile)
    end.

%% Every journal entry is posted by a posting rule: a function (other than
%% `post` itself, which the rules call) or a call that posts directly is
%% refused, naming it.
only_rules_post(Coded) ->
    case [Name || {Name, {_, Body}, _} <- Coded, Name =/= <<"post">>, posts(Body)] of
        [] -> ok;
        Names ->
            io:format("Only posting rules post; these post directly: ~s~n", [lists:join(", ", Names)]),
            erlang:error(posts_outside_a_rule)
    end.

posts([post | _]) -> true;
posts(['core:post' | _]) -> true;
posts([H | T]) -> posts(H) orelse posts(T);
posts(_) -> false.

%% Every posting rule says it posted, once its posting is made (D-4): with
%% POSTING_RULES_LOG set, its name is written to that file, a line each time (`make test-steps-erlang`
%% checks every rule is there). The file's folder is made when missing, and
%% a write that fails fails the posting, so it cannot pass unseen (D-1,
%% docs/pm-quality-and-change-control.md).
posted(Rule) ->
    case os:getenv("POSTING_RULES_LOG") of
        false -> ok;
        "" -> ok;
        File ->
            ok = filelib:ensure_dir(File),
            ok = file:write_file(File, [atom_to_list(Rule), $\n], [append])
    end.

%% Says which functions of other modules the code calls that do not exist.
missing(Bin) ->
    {ok, {app, [{imports, Imports}]}} = beam_lib:chunks(Bin, [imports]),
    [io:format("The entities' code calls ~p:~p/~p, which does not exist.~n", [M, F, A])
     || {M, F, A} <- Imports, M =/= erlang, code:ensure_loaded(M) =:= {module, M} orelse true,
        not erlang:function_exported(M, F, A)],
    ok.

%% The names of the calls declared `(Changes . WHAT)`.
changing(Store, App, What) ->
    case 'app-entities':child(Store, App, <<"Calls">>) of
        undefined -> [];
        B -> [N || E <- children(Store, B), 'app-entities':value(Store, E, <<"Changes">>) =:= What,
                   N <- ['app-entities':name(Store, E)]]
    end.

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
        {ok, [[posting, Fields | Clauses]]} when is_list(Fields) -> posting('app-entities':name(Store, E), Fields, Clauses);
        Other -> erlang:error({not_a_lambda, 'app-entities':name(Store, E), Other})
    end.

%% --- posting rules ----------------------------------------------------------------
%%
%% (posting (FIELD ... &optional FIELD ...) CLAUSE ...) is a function of
%% the instance `i` and a map of the fields, `fields`, that posts one
%% journal entry and returns it. Each field is bound by its name: a field
%% before &optional is refused when it is missing, one after it is
%% `undefined`. The clauses `check` and `where` run in the order they are
%% written, any number of times, before the entry is posted:
%%
%%   (check FORM ...)         run for what they refuse;
%%   (where (NAME FORM) ...)  further names, bound in turn (let*);
%%
%% and these describe the entry, each at most once:
%%
%%   (book FORM)              the book it is numbered in, MAN, SAL, PUR,
%%                            REC, PAY, STK, PRL or ADJ: every rule names
%%                            one, or the code is refused;
%%   (reference FORM)         the entry's reference;
%%   (date FORM)              its date (none: today);
%%   (lines LINE ...)         its lines;
%%   (relations FORM ...)     each a list of #(Relation Target), joined;
%%   (returns FORM)           what the rule returns, `entry` (the entry
%%                            posted) in scope; none, the entry.
%%
%% A LINE is (debit ACCOUNT AMOUNT) or (credit ACCOUNT AMOUNT): the
%% account (an entity) debited or credited the amount. A line whose amount
%% is 0 or undefined is left out, and its account is then not looked up.
%% (when TEST LINE ...) gives its lines only when TEST holds. Any other
%% form is a list of #(Account Amount) lines, the account by its id. The core
%% refuses an entry that does not balance.
posting(Name, Fields, Clauses) ->
    {Required, Optional} = lists:splitwith(fun(F) -> F =/= '&optional' end, Fields),
    Clause = fun(Key) -> case lists:keyfind(Key, 1, [{K, Rest} || [K | Rest] <- Clauses]) of false -> []; {_, Rest} -> Rest end end,
    One = fun(Key) -> case Clause(Key) of [] -> [quote, undefined]; [Form] -> Form end end,
    Book = case Clause(book) of
               [B] -> B;
               _ -> io:format("The posting rule ~s names no book.~n", [Name]),
                    erlang:error(posting_rule_names_no_book)
           end,
    Bound = [[F, ['case', ['maps:get', [quote, F], fields, [quote, undefined]],
                  [[quote, undefined], [refuse, [cat, [list, <<"A posting needs its ">>, atom_to_binary(F), <<".">>]]]],
                  [v, v]]] || F <- Required]
        ++ [[F, ['maps:get', [quote, F], fields, [quote, undefined]]] || F <- Optional, F =/= '&optional'],
    Post = [post, i, One(reference), ['lists:append', [list | [line(L) || L <- Clause(lines)]]],
            ['maps:put', [quote, book], Book, [options, One(date), ['lists:append', [list | Clause(relations)]]]]],
    Returns = case Clause(returns) of [] -> entry; [R] -> R end,
    Posted = ['let', [[entry, Post]], Returns],
    Run = lists:foldr(fun([check | Forms], Inner) -> ['progn' | Forms ++ [Inner]];
                         ([where | Binds], Inner) -> ['let*', Binds, Inner];
                         (_, Inner) -> Inner
                      end, Posted, Clauses),
    {[i, fields], [['let*', Bound, Run]]}.

line([debit, Account, Amount]) -> amount_line(Account, Amount, 1);
line([credit, Account, Amount]) -> amount_line(Account, Amount, -1);
line(['when', Test | Lines]) -> ['if', Test, ['lists:append', [list | [line(L) || L <- Lines]]], [quote, []]];
line(Form) -> Form.

amount_line(Account, Amount, Sign) ->
    ['let', [['|posting amount|', Amount]],
     ['if', ['orelse', ['=:=', '|posting amount|', [quote, undefined]], ['==', '|posting amount|', 0]],
      [quote, []],
      [list, [tuple, [id, Account], ['*', Sign, '|posting amount|']]]]].
