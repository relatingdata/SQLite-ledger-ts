%% The core, in one file: two stores in SQLite, four writes, and the reads.
%%
%%   entities      every thing and every relation of a thing, append-only
%%   journal       one header row per entry: the entry and its date
%%   journal_line  one row per amount: the entry, the account, the amount
%%
%% The four writes, each one transaction, on an instance (a user, a
%% business and a ledger, fixed for its life): create/3, relate/4, copy/3
%% and post/4. Entities are written, never changed: a new version of an
%% entity keeps its name and parent and changes only what it relates to,
%% and every read is of the current_entities view. The entity rule (a
%% name once under a parent) and the accounting rule (an entry adds up to
%% zero within each unit) are enforced here. The reads take the core or an instance. A refusal is thrown
%% as {refused, Message}; a name that is not there as {not_found, Message}.
%%
%% The schema is the TypeScript core's (backend/src/core/store.ts), so
%% either reads what the other wrote. Documented in
%% docs/pm-core-middleware.md, "The core in Erlang".
-module(core).

-export([open/1, close/1, root/1, active/1, stamp/1, installer/1, instance/4, system/3, user/1, business/1, ledger/1, transaction/2,
         create/3, relate/4, copy/3, post/4,
         get/2, child/3, children/2, related/3, value/3, kind_of/2, within/3,
         entry_lines/2, account_lines/2, subtree/2, things/2, history/2, balance/2, has_lines/2, entry_date/2, sums/3]).

-record(core, {db, active, root}).
-record(instance, {core, user, business, ledger}).

-define(INSTALL_USER, 0).
-define(GLOBAL_BUSINESS, <<"Global Business">>).

-define(SCHEMA, <<"
CREATE TABLE IF NOT EXISTS entities (
  row_id      INTEGER PRIMARY KEY,
  entity_id   INTEGER NOT NULL,
  name        TEXT NOT NULL,
  parent_id   INTEGER,
  relation_id INTEGER,
  created_by  INTEGER NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS entities_by_entity ON entities(entity_id, row_id);
CREATE INDEX IF NOT EXISTS entities_by_parent ON entities(parent_id);
CREATE INDEX IF NOT EXISTS entities_by_parent_name ON entities(parent_id, name);

CREATE VIEW IF NOT EXISTS current_entities AS
  SELECT entity_id AS id, name, parent_id, relation_id, created_by, created_at
  FROM entities e
  WHERE row_id = (SELECT MAX(row_id) FROM entities e2 WHERE e2.entity_id = e.entity_id);

CREATE TRIGGER IF NOT EXISTS entities_name_unique BEFORE INSERT ON entities
WHEN EXISTS (
  SELECT 1 FROM current_entities
  WHERE parent_id IS NEW.parent_id AND name = NEW.name AND id != NEW.entity_id
)
BEGIN
  SELECT RAISE(ABORT, 'entities: another entity already has this name under this parent');
END;
CREATE TRIGGER IF NOT EXISTS entities_no_update BEFORE UPDATE ON entities
BEGIN SELECT RAISE(ABORT, 'entities is append-only'); END;
CREATE TRIGGER IF NOT EXISTS entities_no_delete BEFORE DELETE ON entities
BEGIN SELECT RAISE(ABORT, 'entities is append-only'); END;

CREATE TABLE IF NOT EXISTS journal (
  entry_id INTEGER PRIMARY KEY,
  date     TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS journal_line (
  id         INTEGER PRIMARY KEY,
  entry_id   INTEGER NOT NULL REFERENCES journal(entry_id),
  account_id INTEGER NOT NULL,
  amount     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS journal_line_by_account ON journal_line(account_id);
CREATE INDEX IF NOT EXISTS journal_line_by_entry ON journal_line(entry_id);

CREATE TRIGGER IF NOT EXISTS journal_no_update BEFORE UPDATE ON journal
BEGIN SELECT RAISE(ABORT, 'journal is append-only'); END;
CREATE TRIGGER IF NOT EXISTS journal_no_delete BEFORE DELETE ON journal
BEGIN SELECT RAISE(ABORT, 'journal is append-only'); END;
CREATE TRIGGER IF NOT EXISTS journal_line_no_update BEFORE UPDATE ON journal_line
BEGIN SELECT RAISE(ABORT, 'journal_line is append-only'); END;
CREATE TRIGGER IF NOT EXISTS journal_line_no_delete BEFORE DELETE ON journal_line
BEGIN SELECT RAISE(ABORT, 'journal_line is append-only'); END;
">>).

%% --- opening ------------------------------------------------------------------

%% Opens (creating if need be) the database at Path, with Root and Active.
open(Path) ->
    {ok, Db} = esqlite3:open(unicode:characters_to_list(Path)),
    ok = esqlite3:exec(Db, ?SCHEMA),
    Core0 = #core{db = Db},
    {Root, Active} = tx(Core0, fun() ->
        R = ensure(Core0, <<"Root">>, undefined, ?INSTALL_USER),
        {R, maps:get(id, ensure(Core0, <<"Active">>, maps:get(id, R), ?INSTALL_USER))}
    end),
    Core0#core{active = Active, root = Root}.

%% What has been written so far: the last entity row and journal line, so
%% a reader can tell whether anything changed since it last read.
stamp(C) ->
    [[E, L]] = q(C, <<"SELECT (SELECT MAX(row_id) FROM entities), (SELECT MAX(id) FROM journal_line)">>, []),
    {E, L}.

%% The ids every read needs, kept from opening: Root and Active.
root(#core{root = Root}) -> Root.
active(#core{active = Active}) -> Active.

close(#core{db = Db}) -> esqlite3:close(Db).

%% The installation's own instance: it writes as the installer, in no
%% business and no ledger, so it can create, relate and copy but never post.
installer(Core) -> #instance{core = Core, user = ?INSTALL_USER}.

%% The system's own instance in a business and ledger: it writes as the
%% installer, for what the system does by itself on a schedule (posting
%% what has fallen due each day), never on a user's behalf.
system(Core, Business, Ledger) ->
    #instance{business = B, ledger = L} = instance_in(Core, Business, Ledger),
    #instance{core = Core, user = ?INSTALL_USER, business = B, ledger = L}.

instance_in(Core, Business, Ledger) ->
    Businesses = at(Core, [<<"Businesses">>]),
    B = case child(Core, Businesses, Business) of
            undefined -> throw({not_found, <<"No business named \"", Business/binary, "\".">>});
            Found -> maps:get(id, Found)
        end,
    L = case under(Core, B, [<<"Ledgers">>, Ledger]) of
            undefined -> throw({not_found, <<"\"", Business/binary, "\" has no ledger named \"", Ledger/binary, "\".">>});
            LedgerNode -> maps:get(id, LedgerNode)
        end,
    #instance{core = Core, business = B, ledger = L}.

%% An instance: the user must be a user of the business, not retired, and
%% the ledger must exist; the Global Business has no ledger.
instance(Core, User, Business, Ledger) ->
    Businesses = at(Core, [<<"Businesses">>]),
    B = case child(Core, Businesses, Business) of
            undefined -> throw({not_found, <<"No business named \"", Business/binary, "\".">>});
            Found -> maps:get(id, Found)
        end,
    U = case under(Core, B, [<<"Users">>, User]) of
            undefined -> not_a_user(User, Business);
            UserNode ->
                case is(Core, maps:get(id, UserNode), <<"Retired">>) of
                    true -> not_a_user(User, Business);
                    false -> maps:get(id, UserNode)
                end
        end,
    L = case Business of
            ?GLOBAL_BUSINESS -> undefined;
            _ ->
                case under(Core, B, [<<"Ledgers">>, Ledger]) of
                    undefined -> throw({not_found, <<"\"", Business/binary, "\" has no ledger named \"", Ledger/binary, "\".">>});
                    LedgerNode -> maps:get(id, LedgerNode)
                end
        end,
    #instance{core = Core, user = U, business = B, ledger = L}.

%% An instance's user, business and ledger (undefined for none), by id.
user(#instance{user = U}) -> U.
business(#instance{business = B}) -> B.
ledger(#instance{ledger = L}) -> L.

not_a_user(User, Business) ->
    throw({not_found, <<"\"", User/binary, "\" is not a user of \"", Business/binary, "\".">>}).

%% --- the four writes -----------------------------------------------------------

%% The entity of that name under that parent, created if it is not there.
create(#instance{core = Core, user = By}, Name, Parent) ->
    tx(Core, fun() -> ensure(Core, Name, Parent, By) end).

%% Records one relation of a thing; no other relation is touched. The
%% target is a value (a binary), another entity (its id), true (Active),
%% or false or null (none).
relate(#instance{core = Core, user = By}, Thing, Relation, Target) ->
    tx(Core, fun() -> relate(Core, Thing, Relation, Target, By) end).

%% Copies a prototype's children under another entity; a relation to one
%% of the prototype's own children is repointed at the copied child.
copy(#instance{core = Core, user = By}, Prototype, Under) ->
    tx(Core, fun() -> copy(Core, Prototype, Under, By) end).

%% Posts one entry, however many lines: [{Account, Amount}], positive a
%% debit, negative a credit. Options: date (YYYY-MM-DD, today if none) and
%% relations of the entry ([{Relation, Target}]). Lines to one account are
%% added together and a line of nothing is left out. Refused in the Global
%% Business, on or before the ledger's Locked Through date, for an account
%% outside the ledger, when the lines do not add up to zero within each
%% unit, and for a reference the ledger already has. Returns the entry.
post(#instance{ledger = undefined}, _Reference, _Lines, _Options) ->
    throw({refused, <<"The Global Business has no ledger and never trades.">>});
post(#instance{core = Core, user = By, ledger = Ledger}, Reference, Lines, Options) ->
    tx(Core, fun() ->
        Kept = [{A, N} || {A, N} <- merge(Lines), N =/= 0],
        Date = maps:get(date, Options, today()),
        case value(Core, Ledger, <<"Locked Through">>) of
            Locked when is_binary(Locked), Date =< Locked ->
                throw({refused, <<"The ledger is locked through ", Locked/binary, ".">>});
            _ -> ok
        end,
        Totals = lists:foldl(
            fun({Account, Amount}, Acc) ->
                case within(Core, Account, Ledger) of
                    true -> ok;
                    false -> throw({refused, <<"Account ", (maps:get(name, get(Core, Account)))/binary, " is not in this ledger.">>})
                end,
                Unit = unit_of(Core, Account),
                add_to(Unit, Amount, Acc)
            end, [], Kept),
        [throw({refused, <<"\"", Reference/binary, "\" does not add up to zero in ",
                           (case Unit of <<>> -> <<"money">>; _ -> Unit end)/binary,
                           " (out by ", (integer_to_binary(Sum))/binary, ").">>})
         || {Unit, Sum} <- Totals, Sum =/= 0],
        Entries = maps:get(id, ensure(Core, <<"Entries">>, Ledger, By)),
        case child(Core, Entries, Reference) of
            undefined -> ok;
            _ -> throw({refused, <<"An entry named \"", Reference/binary, "\" already exists in this ledger.">>})
        end,
        Entry = maps:get(id, create_new(Core, Reference, Entries, By)),
        Kinds = maps:get(id, ensure_path(Core, [<<"Root">>, <<"Application">>, <<"Kinds">>, <<"Entry">>], By)),
        relate(Core, Entry, <<"Kind">>, Kinds, By),
        [relate(Core, Entry, R, T, By) || {R, T} <- maps:get(relations, Options, [])],
        w(Core, <<"INSERT INTO journal (entry_id, date) VALUES (?1, ?2)">>, [Entry, Date]),
        [w(Core, <<"INSERT INTO journal_line (entry_id, account_id, amount) VALUES (?1, ?2, ?3)">>, [Entry, A, N])
         || {A, N} <- Kept],
        get(Core, Entry)
    end).

%% --- the reads -------------------------------------------------------------------

%% An entity as it is now: #{id, name, parent, relation}, undefined for none.
get(C, Id) ->
    case q(C, <<"SELECT id, name, parent_id, relation_id FROM current_entities WHERE id = ?1">>, [Id]) of
        [Row] -> entity(Row);
        [] -> throw({not_found, <<"No entity ", (integer_to_binary(Id))/binary, ".">>})
    end.

%% The entity of that name directly under Parent (undefined for the top).
child(C, Parent, Name) ->
    case q(C, <<"SELECT id, name, parent_id, relation_id FROM current_entities
                 WHERE parent_id IS ?1 AND name = ?2">>, [Parent, Name]) of
        [Row | _] -> entity(Row);
        [] -> undefined
    end.

%% The entities directly under Parent, oldest first.
children(C, Parent) ->
    [entity(Row) || Row <- q(C, <<"SELECT id, name, parent_id, relation_id FROM current_entities
                                  WHERE parent_id IS ?1 ORDER BY id">>, [Parent])].

%% Every entity from Top down, Top first, each parent before its children
%% (in one query, for reading a whole tree at once).
subtree(C, Top) ->
    [entity(Row) || Row <- q(C, <<"WITH RECURSIVE cur AS MATERIALIZED (
                                     SELECT e.entity_id AS id, e.name, e.parent_id, e.relation_id FROM entities e
                                     JOIN (SELECT MAX(row_id) AS m FROM entities GROUP BY entity_id) x ON e.row_id = x.m),
                                   t(id, name, parent_id, relation_id) AS (
                                     SELECT id, name, parent_id, relation_id FROM cur WHERE id = ?1
                                     UNION ALL
                                     SELECT c.id, c.name, c.parent_id, c.relation_id FROM cur c JOIN t ON c.parent_id = t.id)
                                   SELECT id, name, parent_id, relation_id FROM t ORDER BY id">>, [Top])].

%% The things under Parent, oldest first, each with its kind's name:
%% [{Entity, Kind}], those retired left out (in one query).
things(C, Parent) ->
    Active = (core_of(C))#core.active,
    [{entity([Id, N, P, R]), K} || [Id, N, P, R, K] <- q(C, <<"SELECT c.id, c.name, c.parent_id, c.relation_id, kv.name
        FROM current_entities c
        JOIN current_entities k ON k.parent_id = c.id AND k.name = 'Kind'
        JOIN current_entities kv ON kv.id = k.relation_id
        WHERE c.parent_id = ?1
          AND NOT EXISTS (SELECT 1 FROM current_entities r WHERE r.parent_id = c.id AND r.name = 'Retired' AND r.relation_id = ?2)
        ORDER BY c.id">>, [Parent, Active])].

%% The entity a relation of a thing now relates it to, or undefined.
related(C, Thing, Relation) ->
    case child(C, Thing, Relation) of
        #{relation := Target} when Target =/= undefined -> get(C, Target);
        _ -> undefined
    end.

%% The name of what a relation relates a thing to: its value.
value(C, Thing, Relation) ->
    case related(C, Thing, Relation) of
        undefined -> undefined;
        #{name := Name} -> Name
    end.

kind_of(C, Id) -> value(C, Id, <<"Kind">>).

%% Whether Id is Ancestor or anywhere beneath it.
within(_C, Id, Id) -> true;
within(_C, undefined, _Ancestor) -> false;
within(C, Id, Ancestor) -> within(C, maps:get(parent, get(C, Id)), Ancestor).

%% Every version of an entity, and of each entity directly under it, in
%% the order they were written: [#{id, name, parent, relation, by, at}].
%% Nothing is ever changed in place (entities is append-only), so this is
%% the whole story of what was said about it, by whom and when.
history(C, Id) ->
    [#{id => E, name => N, parent => P, relation => R, by => By, at => At}
     || [E, N, P, R, By, At] <- q(C, <<"SELECT entity_id, name, parent_id, relation_id, created_by, created_at FROM entities
                                       WHERE entity_id = ?1 OR entity_id IN (SELECT id FROM current_entities WHERE parent_id = ?1)
                                       ORDER BY row_id">>, [Id])].

%% An entry's lines, in the order posted: [{Account, Amount}].
entry_lines(C, Entry) ->
    [{A, N} || [A, N] <- q(C, <<"SELECT account_id, amount FROM journal_line WHERE entry_id = ?1 ORDER BY id">>, [Entry])].

%% Every line posted to any of Accounts, oldest entry first (by date, then
%% as posted): [#{entry, date, account, amount}].
account_lines(_C, []) -> [];
account_lines(C, Accounts) ->
    Marks = lists:join(<<",">>, [<<"?">> || _ <- Accounts]),
    Sql = iolist_to_binary([<<"SELECT l.entry_id, j.date, l.account_id, l.amount
                               FROM journal_line l JOIN journal j ON j.entry_id = l.entry_id
                               WHERE l.account_id IN (">>, Marks, <<") ORDER BY j.date, l.entry_id, l.id">>]),
    [#{entry => E, date => D, account => A, amount => N} || [E, D, A, N] <- q(C, Sql, Accounts)].

%% Whether anything has been posted to an account.
has_lines(C, Account) ->
    q(C, <<"SELECT 1 FROM journal_line WHERE account_id = ?1 LIMIT 1">>, [Account]) =/= [].

%% An entry's date, or undefined.
entry_date(C, Entry) ->
    case q(C, <<"SELECT date FROM journal WHERE entry_id = ?1">>, [Entry]) of
        [[Date]] -> Date;
        [] -> undefined
    end.

balance(C, Account) ->
    [[N]] = q(C, <<"SELECT COALESCE(SUM(amount), 0) FROM journal_line WHERE account_id = ?1">>, [Account]),
    N.

%% The sum posted to every account, as #{Account => Sum}: Range may hold
%% from and to (inclusive dates); the entries in Exclude are left out.
sums(C, Range, Exclude) ->
    Where = [<<"j.date >= ?">> || maps:is_key(from, Range)]
         ++ [<<"j.date <= ?">> || maps:is_key(to, Range)]
         ++ [iolist_to_binary([<<"l.entry_id NOT IN (">>, lists:join(<<",">>, [integer_to_binary(E) || E <- Exclude]), <<")">>]) || Exclude =/= []],
    Args = [maps:get(from, Range) || maps:is_key(from, Range)] ++ [maps:get(to, Range) || maps:is_key(to, Range)],
    Sql = iolist_to_binary([<<"SELECT l.account_id, SUM(l.amount) FROM journal_line l JOIN journal j ON j.entry_id = l.entry_id ">>,
                            case Where of [] -> <<>>; _ -> [<<"WHERE ">>, lists:join(<<" AND ">>, Where)] end,
                            <<" GROUP BY l.account_id">>]),
    maps:from_list([{A, N} || [A, N] <- q(C, Sql, Args)]).

%% --- inside the writes -------------------------------------------------------------

ensure(Core, Name, Parent, By) ->
    case child(Core, Parent, Name) of
        undefined -> create_new(Core, Name, Parent, By);
        Found -> Found
    end.

ensure_path(Core, Names, By) ->
    lists:foldl(fun(Name, Parent) -> ensure(Core, Name, maps:get(id, Parent, undefined), By) end, #{}, Names).

%% The entity rule: a name is written once, and no two current entities
%% under one parent share it. (The triggers hold the same rule in SQLite.)
create_new(Core, Name, Parent, By) ->
    case child(Core, Parent, Name) of
        undefined -> ok;
        _ -> throw({refused, <<"\"", Name/binary, "\" already exists under that parent.">>})
    end,
    Id = next_row(Core),
    w(Core,
        <<"INSERT INTO entities (row_id, entity_id, name, parent_id, relation_id, created_by, created_at)
           VALUES (?1, ?1, ?2, ?3, NULL, ?4, datetime('now'))">>, [Id, Name, Parent, By]),
    #{id => Id, name => Name, parent => Parent, relation => undefined}.

point(Core, Id, Target, By) ->
    case get(Core, Id) of
        #{relation := Target} -> ok;
        #{name := Name, parent := Parent} ->
            w(Core,
                <<"INSERT INTO entities (row_id, entity_id, name, parent_id, relation_id, created_by, created_at)
                   VALUES (?1, ?2, ?3, ?4, ?5, ?6, datetime('now'))">>,
                [next_row(Core), Id, Name, Parent, Target, By])
    end.

relate(Core, Thing, Relation, Target, By) ->
    Node = maps:get(id, ensure(Core, Relation, Thing, By)),
    To = case Target of
             null -> undefined;
             false -> undefined;
             true -> Core#core.active;
             Id when is_integer(Id) -> Id;
             Value when is_binary(Value) -> maps:get(id, ensure(Core, Value, Node, By))
         end,
    point(Core, Node, To, By).

copy(Core, Prototype, Under, By) ->
    lists:foreach(
        fun(#{id := Id, name := Name, relation := Relation}) ->
            Made = maps:get(id, ensure(Core, Name, Under, By)),
            copy(Core, Id, Made, By),
            case Relation of
                undefined -> ok;
                _ ->
                    Own = case get(Core, Relation) of
                              #{parent := Id, name := Value} -> maps:get(id, ensure(Core, Value, Made, By));
                              _ -> Relation
                          end,
                    point(Core, Made, Own, By)
            end
        end, children(Core, Prototype)).

%% What an account counts: <<>> is money; anything else is a quantity. Its
%% own Unit, else its prototype's (Instance Of).
unit_of(Core, Account) ->
    case value(Core, Account, <<"Unit">>) of
        undefined ->
            case related(Core, Account, <<"Instance Of">>) of
                undefined -> <<>>;
                #{id := Prototype} ->
                    case value(Core, Prototype, <<"Unit">>) of undefined -> <<>>; Unit -> Unit end
            end;
        Unit -> Unit
    end.

is(Core, Thing, Relation) ->
    case related(Core, Thing, Relation) of
        #{id := Id} -> Id =:= Core#core.active;
        undefined -> false
    end.

at(Core, Names) ->
    case under(Core, undefined, [<<"Root">> | Names]) of
        undefined -> throw({not_found, iolist_to_binary([<<"No \"">>, lists:join(<<" / ">>, Names), <<"\".">>])});
        #{id := Id} -> Id
    end.

under(Core, From, Names) ->
    lists:foldl(fun(_, undefined) -> undefined;
                   (Name, start) -> child(Core, From, Name);
                   (Name, #{id := Id}) -> child(Core, Id, Name)
                end, start, Names).

next_row(Core) ->
    [[N]] = q(Core, <<"SELECT COALESCE(MAX(row_id), 0) + 1 FROM entities">>, []),
    N.

%% Lines to one account added together, in the order each account first appears.
merge(Lines) ->
    lists:foldl(fun({A, N}, Acc) -> add_to(A, N, Acc) end, [], Lines).

add_to(Key, N, Acc) ->
    case lists:keyfind(Key, 1, Acc) of
        {Key, M} -> lists:keyreplace(Key, 1, Acc, {Key, M + N});
        false -> Acc ++ [{Key, N}]
    end.

today() ->
    {{Y, M, D}, _} = calendar:universal_time(),
    iolist_to_binary(io_lib:format("~4..0B-~2..0B-~2..0B", [Y, M, D])).

entity([Id, Name, Parent, Relation]) ->
    #{id => Id, name => Name, parent => Parent, relation => Relation}.

db(#core{db = Db}) -> Db;
db(#instance{core = #core{db = Db}}) -> Db.

%% A query's rows, each a list of its columns; NULL is undefined.
q(C, Sql, Args) ->
    case esqlite3:q(db(C), Sql, Args) of
        Rows when is_list(Rows) -> Rows;
        {error, _} = Error -> error({sqlite, Error, esqlite3:error_info(db(C))})
    end.

%% A statement that returns no rows.
w(C, Sql, Args) -> [] = q(C, Sql, Args), ok.

%% Runs Fun as one transaction: if it throws, nothing it wrote remains. A
%% transaction inside another is part of it.
tx(Core, Fun) ->
    case get(core_transaction) of
        true -> Fun();
        _ ->
            Db = Core#core.db,
            ok = esqlite3:exec(Db, <<"BEGIN">>),
            put(core_transaction, true),
            try Fun() of
                Result -> ok = esqlite3:exec(Db, <<"COMMIT">>), Result
            catch
                Class:Reason:Stack ->
                    esqlite3:exec(Db, <<"ROLLBACK">>),
                    erlang:raise(Class, Reason, Stack)
            after
                erase(core_transaction)
            end
    end.

%% Several writes as one transaction (loading the entities, a call that
%% writes more than once): if any throws, none remains.
transaction(C, Fun) -> tx(core_of(C), Fun).

core_of(#core{} = Core) -> Core;
core_of(#instance{core = Core}) -> Core.
