;;; The application's configuration, read from its Lisp form
;;; (application/application.entities; the format is in the Programmer's
;;; Manual, "Application Configuration as Entities").
;;;
;;; A store is a map: nodes (id -> #(parent pointer name)) and children
;;; (parent -> [id]). The questions the templates ask: a node at a path,
;;; its things in order, its kind, the value of one of its relations, and
;;; the entity a relation points at.

(defmodule app-entities
  (export (read 1) (parse 1) (path 2) (name 2) (kind 2) (things 2)
          (value 3) (value 4) (target 3) (child 3) (relations 2) (references 2)))

(defun read (file)
  (let (((tuple 'ok text) (file:read_file file))) (parse text)))

(defun node (s id) (maps:get id (mref s 'nodes)))
(defun name (s id) (element 3 (node s id)))
(defun raw-children (s id) (maps:get id (mref s 'children) '()))

(defun child (s id n)
  (case (lists:filter (lambda (c) (== (name s c) n)) (raw-children s id))
    ((cons c _) c)
    ('() 'undefined)))

;; The entity a relation points at, or 'undefined.
(defun target (s id relation)
  (case (child s id relation)
    ('undefined 'undefined)
    (c (case (element 2 (node s c)) ('null 'undefined) (t t)))))

(defun value (s id relation)
  (case (target s id relation)
    ('undefined 'undefined)
    (t (name s t))))

(defun value (s id relation default)
  (case (value s id relation) ('undefined default) (v v)))

(defun kind (s id) (value s id #"Kind"))

;; The entity's own values, as #(Relation Value) in name order: each
;; relation child that points at a value child of its own.
(defun relations (s id)
  (lists:filtermap
    (lambda (c)
      (case (element 2 (node s c))
        ('null 'false)
        (v (if (andalso (== (raw-children s c) (list v)) (== (child s c #"Kind") 'undefined))
             (tuple 'true (tuple (name s c) (name s v)))
             'false))))
    (lists:sort (lambda (a b) (=< (name s a) (name s b))) (raw-children s id))))

;; The entity's references to other entities, as #(Relation Target) in
;; name order (not its Kind).
(defun references (s id)
  (lists:filtermap
    (lambda (c)
      (case (element 2 (node s c))
        ('null 'false)
        (v (if (orelse (== (name s c) #"Kind") (== (raw-children s c) (list v)) (=/= (child s c #"Kind") 'undefined))
             'false
             (tuple 'true (tuple (name s c) v))))))
    (lists:sort (lambda (a b) (=< (name s a) (name s b))) (raw-children s id))))

;; Things (children with a Kind) in name order; ordered children's names
;; sort by position.
(defun things (s id)
  (lists:sort (lambda (a b) (=< (name s a) (name s b)))
              (lists:filter (lambda (c) (=/= (child s c #"Kind") 'undefined)) (raw-children s id))))

(defun path (s names)
  (lists:foldl (lambda (n at) (if (== at 'undefined) 'undefined (child s at n))) 'null names))

;; --- reading ---------------------------------------------------------------
;;
;; The Lisp form: (NAME :KIND (> PATH) (KEY . VALUE) (KEY > PATH) CHILD ...),
;; one form, (Root ...), for the whole store.

;; Text to a store of the same shape source-entities:load returns.
(defun parse (text)
  (put 'entities-text text)
  (let* (((tuple (list root) _) (read-forms (tokenise text '()) '()))
         ((tuple store links _) (entity root 'null 0 (tuple (map 'nodes (map) 'children (map)) '() 1))))
    (lists:foldl (lambda (link st) (resolve link st)) store links)))

;; Tokens to forms: a list is #(list Forms).
(defun read-forms (tokens acc)
  (case tokens
    ('() (tuple (lists:reverse acc) '()))
    ((cons 'close more) (tuple (lists:reverse acc) more))
    ((cons 'open more)
     (let (((tuple items rest) (read-forms more '())))
       (read-forms rest (cons (tuple 'list items) acc))))
    ((cons tok more) (read-forms more (cons tok acc)))))

;; One entity's form, added under `parent` as its n-th child. State:
;; #(store links next-id). An ordered child (-) gets a name that sorts by
;; its position.
(defun entity
  (((tuple 'list (cons head parts)) parent n (tuple store links next))
   (let ((nm (case head
               ((tuple 'sym #"-") (list_to_binary (io_lib:format "~8..0B" (list n))))
               (_ (word head)))))
     (parts next parts 0 (tuple (add store next parent 'null nm) links (+ next 1))))))

(defun parts
  ((_ '() _ state) state)
  ((id (cons p more) k state)
   (case p
     ((tuple 'kind kind) (parts id more k (attach-kind id kind state)))
     ((tuple 'list (list (tuple 'sym #">") (tuple 'path segments)))
      (parts id more k (attach-link id segments state)))
     ((tuple 'list (list key (tuple 'sym #".") value))
      (parts id more k (attach-value id (word key) (word value) state)))
     ((tuple 'list (list key (tuple 'sym #">") (tuple 'path segments)))
      (parts id more k (attach-reference id (word key) segments state)))
     ((tuple 'list _) (parts id more (+ k 1) (entity p id k state))))))

(defun word
  (((tuple 'sym b)) b)
  (((tuple 'str b)) b)
  (((tuple 'code b)) b))

(defun attach-kind
  ((id kind (tuple store links next))
   (tuple (add store next id 'null #"Kind")
          (cons (tuple next (list #"Root" #"Application" #"Kinds" kind)) links)
          (+ next 1))))

(defun attach-link
  ((id segments (tuple store links next)) (tuple store (cons (tuple id segments) links) next)))

(defun attach-value
  ((id key value (tuple store links next))
   (let* ((s1 (add store next id 'null key))
          (s2 (add s1 (+ next 1) next 'null value)))
     (tuple (set-pointer s2 next (+ next 1)) links (+ next 2)))))

(defun attach-reference
  ((id key segments (tuple store links next))
   (tuple (add store next id 'null key)
          (cons (tuple next segments) links)
          (+ next 1))))

(defun add (store id parent pointer nm)
  (map 'nodes (maps:put id (tuple parent pointer nm) (mref store 'nodes))
       'children (maps:update_with parent (lambda (l) (++ l (list id))) (list id) (mref store 'children))))

(defun set-pointer (store id target)
  (let (((tuple p _ nm) (maps:get id (mref store 'nodes))))
    (maps:put 'nodes (maps:put id (tuple p target nm) (mref store 'nodes)) store)))

(defun resolve
  (((tuple id names) store) (resolve id names store)))

(defun resolve (id names store)
  (case (path store names)
    ('undefined (error (tuple 'unresolved-path names)))
    (target (set-pointer store id target))))

;; Characters to tokens: open, close, #(sym Bin), #(str Bin), #(kind Bin)
;; and #(path Names); a ; comment runs to the end of its line.
(defun tokenise (bin acc)
  (case bin
    (#b() (lists:reverse acc))
    ((binary ";" (rest binary)) (tokenise (skip-line rest) acc))
    ((binary "(" (rest binary)) (tokenise rest (cons 'open acc)))
    ((binary ")" (rest binary)) (tokenise rest (cons 'close acc)))
    ((binary ":" (rest binary))
     (let (((tuple w more) (word-at rest))) (tokenise more (cons (tuple 'kind w) acc))))
    ((binary "/" (_ binary))
     (let (((tuple segments more) (path-at bin '()))) (tokenise more (cons (tuple 'path segments) acc))))
    ((binary "\"" (rest binary))
     (let (((tuple str more) (quoted rest '() (column-after bin)))) (tokenise more (cons (tuple 'str str) acc))))
    ((binary ch (rest binary)) (when (orelse (== ch 32) (== ch 10) (== ch 13) (== ch 9)))
     (tokenise rest acc))
    (_ (let (((tuple w more) (bare bin #b())))
         (case (andalso (== w #".") (code-start more))
           ('false (tokenise more (cons (tuple 'sym w) acc)))
           (code
            ;; (KEY . (lambda ...)): the code, as its text.
            (let* ((len (form-end code 0 0))
                   ((binary (text binary (size len)) (rest binary)) code))
              (tokenise rest (cons (tuple 'code text) (cons (tuple 'sym w) acc))))))))))

;; The text from a (lambda or a (posting that follows only spaces and
;; newlines, or false.
(defun code-start (bin)
  (case bin
    ((binary c (rest binary)) (when (orelse (== c 32) (== c 10))) (code-start rest))
    ((binary "(lambda" (_ binary)) bin)
    ((binary "(posting" (_ binary)) bin)
    (_ 'false)))

;; The length of the LFE form at the start of bin: strings, comments,
;; character literals (#\x) and |quoted symbols| are skipped.
(defun form-end (bin n depth)
  (case bin
    ((binary "\"" (rest binary)) (form-end-in rest (+ n 1) depth 34))
    ((binary "|" (rest binary)) (form-end-in rest (+ n 1) depth 124))
    ((binary ";" (rest binary)) (form-end-comment rest (+ n 1) depth))
    ((binary "#\\" _ (rest binary)) (form-end rest (+ n 3) depth))
    ((binary c (rest binary)) (when (orelse (== c 40) (== c 91))) (form-end rest (+ n 1) (+ depth 1)))
    ((binary c (rest binary)) (when (orelse (== c 41) (== c 93)))
     (if (== depth 1) (+ n 1) (form-end rest (+ n 1) (- depth 1))))
    ((binary _ (rest binary)) (form-end rest (+ n 1) depth))))

(defun form-end-in (bin n depth close)
  (case bin
    ((binary "\\" _ (rest binary)) (form-end-in rest (+ n 2) depth close))
    ((binary c (rest binary)) (if (== c close) (form-end rest (+ n 1) depth) (form-end-in rest (+ n 1) depth close)))))

(defun form-end-comment (bin n depth)
  (case bin
    ((binary "\n" (rest binary)) (form-end rest (+ n 1) depth))
    ((binary _ (rest binary)) (form-end-comment rest (+ n 1) depth))))

(defun skip-line (bin)
  (case bin
    (#b() bin)
    ((binary "\n" (rest binary)) rest)
    ((binary _ (rest binary)) (skip-line rest))))

(defun path-at (bin segments)
  (case bin
    ((binary "/" (rest binary))
     (let (((tuple w more) (word-at rest))) (path-at more (cons w segments))))
    (_ (tuple (lists:reverse segments) bin))))

(defun word-at (bin)
  (case bin
    ((binary "\"" (rest binary)) (quoted rest '() 0))
    (_ (bare bin #b()))))

;; The column just after the quote that starts bin, in the text being read.
(defun column-after (bin)
  (let* ((text (get 'entities-text))
         (at (- (byte_size text) (byte_size bin))))
    (- at (line-start text at))))

(defun line-start (text at)
  (cond ((== at 0) -1)
        ((== (binary:at text (- at 1)) 10) (- at 1))
        ('true (line-start text (- at 1)))))

(defun bare (bin acc)
  (case bin
    ((binary ch (rest binary))
     (if (lists:member ch (list 32 9 10 13 #\( #\) #\" #\; #\/ #\:))
       (tuple acc bin)
       (bare rest (binary (acc binary) ch))))
    (_ (tuple acc bin))))

;; A JSON string body, up to its closing quote, as UTF-8. A string may
;; also run over lines: each later line is indented to the column just
;; after its opening quote, and that indentation is not part of it.
(defun quoted (bin acc col)
  (case bin
    ((binary "\"" (rest binary)) (tuple (unicode:characters_to_binary (lists:reverse acc)) rest))
    ((binary "\\u" (h binary (size 4)) (rest binary)) (quoted rest (unit (binary_to_integer h 16) acc) col))
    ((binary "\\n" (rest binary)) (quoted rest (cons 10 acc) col))
    ((binary "\\r" (rest binary)) (quoted rest (cons 13 acc) col))
    ((binary "\\t" (rest binary)) (quoted rest (cons 9 acc) col))
    ((binary "\\" ch (rest binary)) (quoted rest (cons ch acc) col))
    ((binary "\n" (rest binary)) (quoted (margin rest col) (cons 10 acc) col))
    ((binary ch (rest binary)) (quoted rest (cons ch acc) col))))

;; bin without up to n spaces at its start.
(defun margin
  (((binary " " (rest binary)) n) (when (> n 0)) (margin rest (- n 1)))
  ((bin _) bin))

;; A \uXXXX unit; a low surrogate joins the high one before it.
(defun unit (n acc)
  (case acc
    ((cons high more) (when (andalso (>= n #xDC00) (< n #xE000) (>= high #xD800) (< high #xDC00)))
     (cons (+ #x10000 (bsl (- high #xD800) 10) (- n #xDC00)) more))
    (_ (cons n acc))))
