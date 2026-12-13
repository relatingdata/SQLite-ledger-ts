;;; The generator's command line.
;;;
;;;   generate <application.entities> <frontend-dir>
;;;
;;; Writes the page of every screen that has a Template into
;;; <frontend-dir>/src/routes<route>/+page.svelte, the stylesheet they
;;; share, the API module (<frontend-dir>/src/lib/api.ts, app-api) and
;;; what the screens do (<frontend-dir>/src/lib/screen-runtime.ts,
;;; app-behaviour);
;;; only files whose text has changed are written. The terminal front
;;; end (tui/) renders these same pages.

(defmodule app-generate
  (export (main 1)))

(defun main
  (((list entities frontend))
   (let* ((s (app-entities:read entities))
          (screens (app-entities:path s (list #"Root" #"Application" #"Screens")))
          (generated (lists:filter (lambda (id) (=/= (app-view:val s id #"Template") 'undefined))
                                   (app-entities:things s screens)))
          (counts0 (lists:foldl (lambda (id acc) (write s id frontend acc)) (tuple 0 0) generated))
          (counts1 (write-file (filename:join frontend "src/lib/generated.css") (app-css:stylesheet s) counts0))
          ((tuple (quote ok) runtime) (file:read_file (filename:join frontend "src/lib/api-runtime.ts")))
          (counts2 (write-file (filename:join frontend "src/lib/api.ts") (app-api:module s runtime) counts1))
          ((tuple (quote ok) library) (file:read_file (filename:join frontend "src/lib/screen-library.ts")))
          (counts (write-file (filename:join frontend "src/lib/screen-runtime.ts") (app-behaviour:module s library) counts2)))
     (io:format "Generated ~p screens from ~s: ~p written, ~p unchanged.~n"
                (list (length generated) entities (element 1 counts) (element 2 counts)))))
  ((args) (io:format "Usage: generate <application.entities> <frontend-dir>~nGot ~p~n" (list args)) (halt 2)))

(defun write
  ((s id frontend (tuple written unchanged)) (write s id frontend written unchanged)))

(defun write (s id frontend written unchanged)
  (let* ((route (app-entities:name s id))
         (path (filename:join (list frontend "src/routes" (binary_to_list (string:trim route 'leading "/")) "+page.svelte")))
         (text (app-svelte:screen s id)))
    (write-file path text (tuple written unchanged))))

;; Writes a file only when its text has changed.
(defun write-file
  ((path text (tuple written unchanged)) (write-file path text written unchanged)))

(defun write-file (path iolist written unchanged)
  (let ((text (unicode:characters_to_binary iolist)))
    (case (file:read_file path)
      ((tuple 'ok same) (when (== same text)) (tuple written (+ unchanged 1)))
      (_ (filelib:ensure_dir path)
         (file:write_file path text)
         (io:format "  ~s~n" (list path))
         (tuple (+ written 1) unchanged)))))
