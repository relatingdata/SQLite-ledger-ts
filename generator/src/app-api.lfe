;;; The frontend's API module (frontend/src/lib/api.ts) from the entities.
;;;
;;; One exported interface per Record (Application / Records) and one
;;; client function per Call that has a Client. A call's client function
;;; takes its Takes, sends its Sends (by default the names in Takes, in
;;; order) or its Values, with Lines as the request's extra lines, and
;;; reads the reply as its Reads says, or by declaration: one Column, the
;;; record it Gives (its fields, a call's own Field overriding how one is
;;; read), its own Fields, or nothing. A Call with Code is that code.
;;; What every call shares (the request, the CSV codec, the branded
;;; names, the decoders) is the runtime, frontend/src/lib/api-runtime.ts;
;;; the module re-exports it, and imports from it the names it uses.

(defmodule app-api
  (export (module 2)))

(defun value (s id rel) (app-entities:value s id rel))
(defun value (s id rel default) (app-entities:value s id rel default))

(defun module (s runtime)
  (let* ((records (things-of s (list #"Root" #"Application" #"Records")))
         (calls (lists:filter (lambda (c) (=/= (value s c #"Client") 'undefined))
                              (things-of s (list #"Root" #"Application" #"Calls"))))
         (body (unicode:characters_to_binary
                 (list (lists:map (lambda (r) (interface s r)) records)
                       (lists:map (lambda (c) (client s c)) calls))))
         ((tuple values types) (runtime-names runtime)))
    (list #"// Generated from application/application.entities by generator/src/app-api.lfe.\n"
          #"// Not source: change the Records and Calls there (docs/pm-frontend-reference.md).\n"
          (imports #"import" (used values body))
          (imports #"import type" (used types body))
          #"export * from './api-runtime';\n"
          body)))

(defun things-of (s path)
  (case (app-entities:path s path)
    ('undefined '())
    (id (app-entities:things s id))))

;; --- the runtime's names ----------------------------------------------------

;; The runtime's exported names: #(Values Types).
(defun runtime-names (text)
  (let ((found (case (re:run text #"(?m)^export (?:async )?(function|const|class|type|interface) (\\w+)"
                             '(global #(capture all_but_first binary)))
                 ((tuple 'match ms) ms)
                 ('nomatch '()))))
    (tuple (lists:usort (lists:filtermap (lambda (m) (case m ((list k n) (when (orelse (== k #"type") (== k #"interface"))) 'false) ((list _ n) (tuple 'true n)))) found))
           (lists:usort (lists:filtermap (lambda (m) (case m ((list k n) (when (orelse (== k #"type") (== k #"interface"))) (tuple 'true n)) (_ 'false))) found)))))

(defun used (names body)
  (lists:filter (lambda (n) (=/= (re:run body (list #"\\b" n #"\\b")) 'nomatch)) names))

(defun imports
  ((_ '()) #"")
  ((how names) (list how #" { " (lists:join #", " names) #" } from './api-runtime';\n")))

;; --- records ------------------------------------------------------------------

(defun doc (s id indent)
  (case (value s id #"Doc")
    ('undefined #"")
    (text (list indent (binary:replace text #"\n" (iolist_to_binary (list #"\n" indent)) '(global)) #"\n"))))

(defun interface (s r)
  (list (doc s r #"")
        #"export interface " (app-entities:name s r) #" {\n"
        (lists:map (lambda (f)
                     (list (doc s f #"  ")
                           #"  " (value s f #"Name") (if (== (value s f #"Optional") #"yes") #"?" #"") #": "
                           (value s f #"Type" #"string") #";\n"))
                   (fields s r))
        #"}\n"))

(defun fields (s id)
  (lists:filter (lambda (c) (== (value s c #"Kind") #"Field")) (app-entities:things s id)))

;; --- calls --------------------------------------------------------------------

(defun client (s c)
  (let ((name (value s c #"Client")))
    (case (value s c #"Code")
      ('undefined
       (let* ((takes (value s c #"Takes" #""))
              (sends (case (value s c #"Values")
                       ('undefined (list #"[" (value s c #"Sends" (lists:join #", " (parameter-names takes))) #"]"))
                       (v v)))
              (table (== (value s c #"As") #"table"))
              ((tuple fn lines) (case (value s c #"Lines")
                                  ('undefined (tuple (if table #"callTable" #"callRow") #""))
                                  (l (tuple #"callRowWithLines" (list #", " l))))))
         (list (doc s c #"")
               #"export const " name #" = (" takes #") =>\n"
               #"  " fn #"('" (app-entities:name s c) #"', " sends lines #", " (reads s c table) #");\n")))
      (code (list (doc s c #"") #"export const " name #" = " code #";\n")))))

;; How the reply is read.
(defun reads (s c table)
  (case (value s c #"Reads")
    ('undefined
     (case (tuple (value s c #"Column") (value s c #"Gives") (fields s c))
       ((tuple 'undefined 'undefined '()) #"() => undefined")
       ((tuple column 'undefined _) (when (=/= column 'undefined))
        (if table (list #"(f) => f." column) (list #"(f) => f[" column #"]")))
       ((tuple 'undefined 'undefined own)
        (list #"(f) => ({ " (lists:join #", " (read-fields s own '() table)) #" })"))
       ((tuple 'undefined gives own)
        (let ((r (app-entities:path s (list #"Root" #"Application" #"Records" gives))))
          (list #"(f): " gives #" => ({ " (lists:join #", " (read-fields s (fields s r) own table)) #" })")))))
    (r r)))

;; Each field as `name: how it is read`, a call's own Field of the same
;; Name (with a Parse) overriding the record's.
(defun read-fields (s fs own table)
  (lists:map
    (lambda (pair)
      (let* (((tuple f i) pair)
             (name (value s f #"Name"))
             (over (lists:search (lambda (o) (== (value s o #"Name") name)) own)))
        (list name #": "
              (case over
                ((tuple 'value o) (value s o #"Parse"))
                ('false (standard (value s f #"Type" #"string")
                                  (if table (list #"f." name) (list #"f[" (integer_to_binary i) #"]"))))))))
    (lists:zip fs (lists:seq 0 (- (length fs) 1)))))

;; A column (or position) read as a type.
(defun standard (type ref)
  (case type
    (#"string" ref)
    (#"number" (list #"Number(" ref #")"))
    (#"boolean" (list ref #" === 'true'"))
    (#"string | null" (list ref #" || null"))
    (#"number | null" (list ref #" === '' ? null : Number(" ref #")"))
    (other (list ref #" as " other))))

;; The names in a parameter list: each top-level parameter's name.
(defun parameter-names (takes)
  (lists:filtermap
    (lambda (p)
      (case (re:run p #"^\\s*(\\w+)" '(#(capture all_but_first binary)))
        ((tuple 'match (list n)) (tuple 'true n))
        ('nomatch 'false)))
    (top-level (binary_to_list takes) 0 '() '())))

;; A list split at its commas that are not inside brackets.
(defun top-level
  (('() _ cur acc) (lists:reverse (if (== cur '()) acc (cons (list_to_binary (lists:reverse cur)) acc))))
  (((cons #\, rest) 0 cur acc) (top-level rest 0 '() (cons (list_to_binary (lists:reverse cur)) acc)))
  (((cons ch rest) depth cur acc)
   (let ((d (cond ((lists:member ch '(#\( #\[ #\{ #\<)) (+ depth 1))
                  ((andalso (lists:member ch '(#\) #\] #\} #\>)) (> depth 0)
                            (not (andalso (== ch #\>) (=/= cur '()) (== (hd cur) #\=)))) (- depth 1))
                  ('true depth))))
     (top-level rest d (cons ch cur) acc))))
