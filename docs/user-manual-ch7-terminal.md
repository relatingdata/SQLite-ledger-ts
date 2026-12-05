# Chapter 7 --- The Terminal

Everything this manual shows in the browser can also be done in a terminal, with no browser at all: over an SSH connection to a server, on a machine with no desktop, or simply in the terminal window a bookkeeper already has open. This chapter says what the terminal version is, how to start it, and how it is used. Chapters 3b, 4b and 5b, which follow, show the three tutorial businesses in it.

\clearpage

## The same application, in characters

The terminal version is not a second application with screens of its own. It is the web application's own pages --- the same program, the same menus, forms, reports and checks --- drawn in a terminal's character cells instead of a browser's pixels. Whatever a page does in the browser, it does in the terminal, because it is the same page:

- every page has the same words in the same places as in the browser, a terminal's 264 characters across being a browser window 1,848 pixels wide;
- each box is drawn with lines and corners, a field's label set into the top edge of its box and a group's title into its border, as the browser draws them;
- the menu's sections run across the top bar, and the chosen section's links run down the side;
- a box is as wide as it is in the browser: the login and the session page are small boxes in the middle of the window, and a field fills the width of its form.

The pictures in these chapters are drawn from real text, captured from the running program: each character in its cell, and every box in the line-drawing characters (`─` `│` `╭` `╮` `╰` `╯`) the terminal draws it with, drawn as solid lines with rounded corners. This is the login page, a small box in the middle of the window, as in the browser:

![The same application, in characters](manual-images-tutorial-tui/01-login.png){height=70%}

## The terminal's size

The terminal version is laid out to the size of the terminal it runs in, as a page in a browser is laid out to its window: each page fills the terminal's width, and a page longer than the terminal scrolls. If the terminal is resized while the program runs, the page is laid out again at once at the new size.

When it starts, it asks the terminal to be **264 columns by 72 lines**, and when it ends, asks it back to the size it was. A terminal window that can change size does; a terminal of a fixed size (a text console, say, of 132 by 66) stays as it is, and the pages are laid out to that size instead. To ask for another size, start it with `--size`, giving columns and lines:

```
make text-frontend SIZE=132x66
```

It never maximises the window or changes its size in any other way. Every picture in Chapters 3b, 4b and 5b shows a terminal of 264 by 72, the size the terminal version's tests run it at.

## Starting it

The terminal version talks to the same server as the browser does, so the server runs as usual (`make backend`, or `make dev` for the server and the web app together). Then, in the terminal to use it in:

```
make text-frontend
```

builds it and starts it in that terminal. It opens on the login page, as the browser does. **Ctrl+C** leaves it.

## Moving around

The terminal is used as the browser is:

- **Tab** and **Shift+Tab** move from one field, button or link to the next, in the order the page has them;
- typing goes into the field that has the cursor; **Enter** in a field submits its form, and on a button or link presses or follows it;
- **Space** ticks a checkbox;
- in a list, **↑** and **↓** choose the next and previous item, **Home** and **End** the first and last, and typing the start of an item's name chooses it, as in a browser's list;
- the mouse works as in the browser: a click on a link, button, field or list does what a click does there, and the wheel, **PageUp** and **PageDown** scroll a page longer than the terminal;
- a paste (the terminal's own paste) goes into the field as one piece, replacing any text selected in it (**Shift** with the arrows, **Home** or **End** selects).

When a page asks before it does something ("Delete this? It cannot be undone."), the question is shown in a box over the page, headed "localhost says", as a browser shows it: **Enter** is OK, **Escape** is Cancel.

\clearpage

## The home page

After logging in and choosing a business, its ledger and the language (the session page, as in the browser), the home page shows the menu: its sections across the top bar, the chosen section's links down the side.

![The home page](manual-images-tutorial-tui/03-home.png){height=70%}

\clearpage

## A form

A form looks as it does in the browser. This is the Cash Sale, from Chapter 3b: the date and the location to dispatch from in their boxes, the lines of the sale as a table, the payment method, and the button that completes the sale.

![A form](manual-images-tutorial-tui/16-cash-sale.png){height=70%}

## What it keeps

- **The login** lasts as long as the terminal version runs, as a browser tab's does; starting it again starts at the login page.
- **The language, and the business chosen,** are kept for the next time, in `~/.sql-ledger-ts-tui/local-storage.json`, as a browser keeps them.
- **What a page reports to its console**, and any error, goes to `~/.sql-ledger-ts-tui/console.log`, where a browser would show it in its developer tools.
- **A download** (an export, a report saved as a file) is saved in the folder the terminal version was started in, under the name the browser would give it.

## What the terminal cannot show

- Lines drawn as pictures (the org chart's connecting lines) and images are not drawn; the boxes they join are.
- A date field shows and takes its date as `YYYY-MM-DD`; there is no calendar to pick from.
- Hebrew and Arabic read left to right.
- Nothing is animated; each page is shown as it ends up.
- `Print` prints nothing: a terminal has no printer dialog.
