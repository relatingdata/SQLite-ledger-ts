#!/bin/sh
# Fetches and builds esqlite (SQLite for Erlang, with SQLite itself
# compiled in), pinned to the release the core is built and tested
# against, into core/deps/esqlite: its modules in ebin/, its NIF in priv/.
# Built here with the C compiler, without rebar3, so nothing is fetched
# from hex. Already-built esqlite is left alone.
set -eu
cd "$(dirname "$0")"
if [ -f deps/esqlite/ebin/esqlite3.beam ] && [ -f deps/esqlite/priv/esqlite3_nif.so ]; then exit 0; fi
rm -rf deps/esqlite
mkdir -p deps
git clone --quiet https://github.com/mmzeeman/esqlite deps/esqlite
git -C deps/esqlite checkout --quiet 966727996031bc2e21d0b01aba06caacc9693181   # 0.10.0
ERTS=$(erl -noshell -eval 'io:format("~s/erts-~s/include", [code:root_dir(), erlang:system_info(version)]), halt().')
mkdir -p deps/esqlite/priv deps/esqlite/ebin
cc -O2 -fPIC -shared -I"$ERTS" -Ideps/esqlite/c_src/sqlite3 \
  -DSQLITE_THREADSAFE=1 -DSQLITE_DQS=0 -DSQLITE_OMIT_DEPRECATED -DSQLITE_USE_URI \
  deps/esqlite/c_src/esqlite3_nif.c deps/esqlite/c_src/sqlite3/sqlite3.c \
  -o deps/esqlite/priv/esqlite3_nif.so
erlc -o deps/esqlite/ebin deps/esqlite/src/*.erl
cp deps/esqlite/src/esqlite.app.src deps/esqlite/ebin/esqlite.app
