%% The Erlang core (core.erl), each test on a database of its own.
%% Run via `make test-unit-core-erlang`; listed in docs/pm-core-middleware.md,
%% "The core in Erlang".
-module(core_tests).
-include_lib("eunit/include/eunit.hrl").

fresh() ->
    File = filename:join(os:getenv("TMPDIR", "/tmp"), "core-erl-" ++ integer_to_list(erlang:unique_integer([positive])) ++ ".sqlite"),
    file:delete(File),
    core:open(list_to_binary(File)).

id(#{id := Id}) -> Id.

%% A business with a user and an Actual ledger holding Cash and Sales
%% (money) and Ice (counted in bags), made as the installer makes them.
business(Core) ->
    I = core:installer(Core),
    Root = id(core:child(Core, undefined, <<"Root">>)),
    Businesses = id(core:create(I, <<"Businesses">>, Root)),
    B = id(core:create(I, <<"Ice">>, Businesses)),
    _ = id(core:create(I, <<"ann">>, id(core:create(I, <<"Users">>, B)))),
    Ledger = id(core:create(I, <<"Actual">>, id(core:create(I, <<"Ledgers">>, B)))),
    Accounts = id(core:create(I, <<"Accounts">>, Ledger)),
    Cash = id(core:create(I, <<"Cash">>, Accounts)),
    Sales = id(core:create(I, <<"Sales">>, Accounts)),
    Bags = id(core:create(I, <<"Ice">>, Accounts)),
    core:relate(I, Bags, <<"Unit">>, <<"bag">>),
    {core:instance(Core, <<"ann">>, <<"Ice">>, <<"Actual">>), Ledger, Cash, Sales, Bags}.

create_is_get_or_create_test() ->
    Core = fresh(),
    I = core:installer(Core),
    Root = id(core:child(Core, undefined, <<"Root">>)),
    A = core:create(I, <<"A">>, Root),
    ?assertEqual(A, core:create(I, <<"A">>, Root)),
    ?assertEqual([<<"Active">>, <<"A">>], [N || #{name := N} <- core:children(Core, Root)]).

relate_holds_a_value_an_entity_yes_or_nothing_test() ->
    Core = fresh(),
    I = core:installer(Core),
    Root = id(core:child(Core, undefined, <<"Root">>)),
    T = id(core:create(I, <<"Thing">>, Root)),
    Other = id(core:create(I, <<"Other">>, Root)),
    core:relate(I, T, <<"Colour">>, <<"red">>),
    core:relate(I, T, <<"Friend">>, Other),
    core:relate(I, T, <<"Open">>, true),
    ?assertEqual(<<"red">>, core:value(Core, T, <<"Colour">>)),
    ?assertEqual(Other, id(core:related(Core, T, <<"Friend">>))),
    ?assertEqual(<<"Active">>, core:value(Core, T, <<"Open">>)),
    core:relate(I, T, <<"Colour">>, <<"blue">>),
    core:relate(I, T, <<"Open">>, false),
    ?assertEqual(<<"blue">>, core:value(Core, T, <<"Colour">>)),
    ?assertEqual(undefined, core:related(Core, T, <<"Open">>)),
    ?assertEqual(Other, id(core:related(Core, T, <<"Friend">>))).

copy_repoints_a_relation_to_the_prototypes_own_child_test() ->
    Core = fresh(),
    I = core:installer(Core),
    Root = id(core:child(Core, undefined, <<"Root">>)),
    Proto = id(core:create(I, <<"Proto">>, Root)),
    Elsewhere = id(core:create(I, <<"Elsewhere">>, Root)),
    Inner = id(core:create(I, <<"Inner">>, Proto)),
    core:relate(I, Inner, <<"Colour">>, <<"red">>),
    core:relate(I, Inner, <<"Friend">>, Elsewhere),
    Copy = id(core:create(I, <<"Copy">>, Root)),
    core:copy(I, Proto, Copy),
    Copied = id(core:child(Core, Copy, <<"Inner">>)),
    ?assertNotEqual(Inner, Copied),
    ?assertEqual(<<"red">>, core:value(Core, Copied, <<"Colour">>)),
    ?assertEqual(Copied, maps:get(parent, core:get(Core, id(core:child(Core, Copied, <<"Colour">>))))),
    ?assertEqual(Elsewhere, id(core:related(Core, Copied, <<"Friend">>))).

post_records_an_entry_that_adds_up_to_zero_in_each_unit_test() ->
    Core = fresh(),
    {I, _Ledger, Cash, Sales, Bags} = business(Core),
    Entry = core:post(I, <<"S-1">>, [{Cash, 500}, {Sales, -300}, {Sales, -200}, {Bags, 0}],
                      #{date => <<"2027-01-05">>, relations => [{<<"Description">>, <<"Ice sold">>}]}),
    ?assertEqual(<<"Entry">>, core:kind_of(Core, id(Entry))),
    ?assertEqual(<<"Ice sold">>, core:value(Core, id(Entry), <<"Description">>)),
    ?assertEqual([{Cash, 500}, {Sales, -500}], core:entry_lines(Core, id(Entry))),
    ?assertEqual(500, core:balance(Core, Cash)),
    ?assertEqual([#{entry => id(Entry), date => <<"2027-01-05">>, account => Sales, amount => -500}], core:account_lines(Core, [Sales])).

post_refuses_and_leaves_nothing_behind_test() ->
    Core = fresh(),
    {I, Ledger, Cash, Sales, Bags} = business(Core),
    Refused = fun(Ref, Lines, Options) ->
        try core:post(I, Ref, Lines, Options), posted
        catch throw:{refused, Message} -> Message
        end
    end,
    ?assertEqual(<<"\"S-1\" does not add up to zero in money (out by 100).">>, Refused(<<"S-1">>, [{Cash, 500}, {Sales, -400}], #{})),
    ?assertEqual(<<"\"S-2\" does not add up to zero in bag (out by 3).">>, Refused(<<"S-2">>, [{Cash, 500}, {Sales, -500}, {Bags, 3}], #{})),
    ?assertEqual(undefined, core:child(Core, Ledger, <<"Entries">>)),
    ?assertEqual(0, core:balance(Core, Cash)),
    posted = Refused(<<"S-3">>, [{Cash, 1}, {Sales, -1}], #{date => <<"2027-01-01">>}),
    ?assertEqual(<<"An entry named \"S-3\" already exists in this ledger.">>, Refused(<<"S-3">>, [{Cash, 1}, {Sales, -1}], #{})),
    core:relate(I, Ledger, <<"Locked Through">>, <<"2027-01-31">>),
    ?assertEqual(<<"The ledger is locked through 2027-01-31.">>, Refused(<<"S-4">>, [{Cash, 1}, {Sales, -1}], #{date => <<"2027-01-31">>})),
    posted = Refused(<<"S-5">>, [{Cash, 1}, {Sales, -1}], #{date => <<"2027-02-01">>}),
    Outside = id(core:create(core:installer(Core), <<"Outside">>, id(core:child(Core, undefined, <<"Root">>)))),
    ?assertEqual(<<"Account Outside is not in this ledger.">>, Refused(<<"S-6">>, [{Outside, 1}, {Sales, -1}], #{date => <<"2027-03-01">>})),
    ?assertEqual(#{Cash => 2, Sales => -2}, core:sums(Core, #{}, [])),
    ?assertEqual(#{Cash => 1, Sales => -1}, core:sums(Core, #{from => <<"2027-02-01">>}, [])).

the_installer_and_the_global_business_never_post_test() ->
    Core = fresh(),
    ?assertThrow({refused, <<"The Global Business has no ledger and never trades.">>}, core:post(core:installer(Core), <<"X">>, [], #{})).

an_instance_needs_a_user_of_the_business_and_its_ledger_test() ->
    Core = fresh(),
    business(Core),
    ?assertThrow({not_found, <<"\"bob\" is not a user of \"Ice\".">>}, core:instance(Core, <<"bob">>, <<"Ice">>, <<"Actual">>)),
    ?assertThrow({not_found, <<"\"Ice\" has no ledger named \"Budget\".">>}, core:instance(Core, <<"ann">>, <<"Ice">>, <<"Budget">>)),
    ?assertThrow({not_found, <<"No business named \"Fire\".">>}, core:instance(Core, <<"ann">>, <<"Fire">>, <<"Actual">>)).
