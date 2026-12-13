;;; What the generated screens do, by name (frontend/src/lib/screen-runtime.ts),
;;; from the entities.
;;;
;;; Each Behaviours thing under Application / Behaviours (sources,
;;; actions, reports, ...) is one exported table: its Type is what each of
;;; its entries is, and each Behaviour under it is one entry, its Code (a
;;; TypeScript function) under its name. A screen names the entries it
;;; uses (its Source, Action, Report and the rest). What the entries share
;;; (types, helpers) is the library, frontend/src/lib/screen-library.ts:
;;; the module re-exports it, and imports each name its entries use from
;;; the library, or from where the library imports it.

(defmodule app-behaviour
  (export (module 2)))

(defun value (s id rel) (app-entities:value s id rel))

(defun module (s library)
  (let* ((tables (case (app-entities:path s (list #"Root" #"Application" #"Behaviours"))
                   ('undefined '())
                   (id (app-entities:things s id))))
         (body (unicode:characters_to_binary (lists:map (lambda (tb) (table s tb)) tables))))
    (list #"// Generated from application/application.entities by generator/src/app-behaviour.lfe.\n"
          #"// Not source: change the Behaviours there (docs/pm-frontend-reference.md).\n"
          (imports library body)
          #"export * from './screen-library';\n\n"
          body)))

(defun table (s tb)
  (list (doc s tb #"")
        #"export const " (app-entities:name s tb) #": Record<string, " (value s tb #"Type") #"> = {\n"
        (lists:map (lambda (e)
                     (list (doc s e #"  ")
                           #"  " (app-entities:name s e) #": " (indented (value s e #"Code") #"  ") #",\n"))
                   (app-entities:things s tb))
        #"};\n\n"))

(defun doc (s id indent)
  (case (value s id #"Doc")
    ('undefined #"")
    (text (list indent (indented text indent) #"\n"))))

;; Text whose later lines are indented further.
(defun indented (text indent)
  (binary:replace text #"\n" (iolist_to_binary (list #"\n" indent)) '(global)))

;; --- imports -----------------------------------------------------------------

;; One import per module for the names the body uses: the library's own
;; exports from the library, and each name the library imports from
;; where it imports it (as it imports it: a type, or renamed).
(defun imports (library body)
  (let* ((own (lists:map (lambda (spec-name) (tuple #"./screen-library" (element 1 spec-name) (element 2 spec-name))) (exported library)))
         (theirs (imported library))
         (used (lists:filter (lambda (spec) (word? (element 3 spec) body)) (++ theirs own)))
         (modules (lists:usort (lists:map (lambda (spec) (element 1 spec)) used))))
    (lists:map (lambda (m)
                 (let ((specs (lists:usort (lists:filtermap (lambda (spec) (if (== (element 1 spec) m) (tuple 'true (element 2 spec)) 'false)) used))))
                   (list #"import { " (lists:join #", " specs) #" } from '" m #"';\n")))
               modules)))

(defun word? (name body)
  (=/= (re:run body (list #"(?<![\\w$.])" name #"(?![\\w$])")) 'nomatch))

;; The library's exported names, #(Spec Name): a type is imported as one.
(defun exported (library)
  (case (re:run library #"(?m)^export (?:async )?(function|const|class|type|interface) (\\w+)"
                '(global #(capture all_but_first binary)))
    ((tuple 'match ms)
     (lists:map (lambda (m)
                  (case m
                    ((list k n) (when (orelse (== k #"type") (== k #"interface"))) (tuple (list #"type " n) n))
                    ((list _ n) (tuple n n))))
                ms))
    ('nomatch '())))

;; What the library imports: #(Module Spec LocalName) for each name, Spec
;; as written there (`type X`, `X as Y`).
(defun imported (library)
  (case (re:run library #"(?ms)^import (type )?\\{([^}]*)\\} from '([^']+)';"
                '(global #(capture all_but_first binary)))
    ((tuple 'match ms)
     (lists:flatmap
       (lambda (m)
         (let (((list all-type names module) m))
           (lists:filtermap
             (lambda (raw)
               (case (string:trim raw)
                 (#"" 'false)
                 (spec
                  (let* ((typed (orelse (=/= all-type #"") (== (binary:part spec 0 (min 5 (byte_size spec))) #"type ")))
                         (bare (re:replace spec #"^type\\s+" #"" '(#(return binary))))
                         (local (case (binary:split bare #" as ")
                                  ((list _ l) (string:trim l))
                                  ((list l) l))))
                    (tuple 'true (tuple module (if (andalso typed (=/= (binary:part spec 0 (min 5 (byte_size spec))) #"type ")) (list #"type " bare) spec) local))))))
             (binary:split names #"," '(global)))))
       ms))
    ('nomatch '())))
