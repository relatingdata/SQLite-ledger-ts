;;; The generated pages' one stylesheet, from the Rule entities under
;;; Application/Styles: each rule's Selector, and every other value of it
;;; as a CSS property. Every selector is scoped under .generated, the class
;;; each generated page carries, so no hand-written page is affected; a
;;; selector starting & is the generated page's own element (&.app-frame
;;; is .generated.app-frame).

(defmodule app-css
  (export (stylesheet 1)))

(defun stylesheet (s)
  (let ((styles (app-entities:path s (list #"Root" #"Application" #"Styles"))))
    (list #"/* Generated from application/application.entities (Application/Styles). Not source. */\n"
          (lists:map (lambda (r) (rule s r)) (app-entities:things s styles)))))

(defun rule (s r)
  (let* ((selectors (binary:split (app-entities:value s r #"Selector") #"," '(global trim_all)))
         (scoped (lists:join #", " (lists:map (lambda (sel) (scope (string:trim sel))) selectors)))
         (props (lists:filter (lambda (p) (=/= (element 1 p) #"Selector")) (app-entities:relations s r))))
    (list scoped #" {\n"
          (lists:map (lambda (p) (list #"  " (element 1 p) #": " (element 2 p) #";\n")) props)
          #"}\n")))

;; A selector under .generated: inside it, or (starting &) the page's own element.
(defun scope (sel)
  (case sel
    ((binary "&" (rest binary)) (list #".generated" rest))
    (_ (list #".generated " sel))))
