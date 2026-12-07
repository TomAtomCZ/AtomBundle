# Upgrade from 3.x to 4.0

The requirements are the same as in 3.3 (PHP 8.1+, Symfony 6.4, 7.4 or 8). After the update, run
`php bin/console assets:install` (usually done by the Composer `auto-scripts`) and clear the cache.

## CSRF protection is required

All requests saving data – `atom_save`, `atom_entity_save` and `atom_upload_image` – require a CSRF token now.

* enable CSRF protection (it is enabled by default when sessions are enabled), otherwise every save fails with
  _"CSRF protection is not enabled"_:

```yml
framework:
  csrf_protection: true
```

* if you __override `_metas.html.twig`__ (`templates/bundles/TomAtomAtomBundle/atom/_metas.html.twig`), copy it
  from the bundle again: the token is rendered in `data-csrf-token` of `#atom-config` and the editor assets changed
  (see below). Otherwise every save fails with _"Invalid CSRF token"_ (HTTP 403)
* your own code calling these routes must send the token (token id `atom_edit`) in the `X-CSRF-Token` header or in
  the `_token` field

## Atom Entities are signed

`{% atomentity %}` renders a `data-atom-signature` (HMAC of the entity, the method and the id, made with
`kernel.secret`) and `atom_entity_save` saves only these signed combinations, so it cannot be used to call another
method or another entity anymore.

* `APP_SECRET` must be set, otherwise Atom Entities cannot be saved
* changing `APP_SECRET` invalidates the signatures in pages that are already open (or stored in an HTTP cache),
  reload them
* your own markup or code posting to `atom_entity_save` must send the `signature` rendered by the tag

## CKEditor was replaced by Jodit

CKEditor 4.5.9 (end-of-life, with known XSS vulnerabilities) was removed, Atoms are edited by the bundled
[Jodit](https://xdsoft.net/jodit/) editor (`public/js/lib/jodit`).

* links to `bundles/tomatomatom/js/lib/ckeditor/…` no longer work, everything the editor needs is loaded by
  `_metasAction`
* customizations of the bundled CKEditor (its config or plugins) are not used anymore
* saving (Save button and Ctrl+S), image upload (drag & drop, paste), choosing uploaded images and YouTube/Vimeo
  embedding work as before

## jQuery is not required

The frontend is plain JavaScript, you can remove jQuery from your layout, unless your project uses it itself.

The unused legacy `public/js/atom.js` (Raptor editor) was removed, remove it from your templates if you still link it.

## Only images can be uploaded

Only JPEG, PNG, GIF, WebP and BMP images can be uploaded. The type is detected from the file content and the file
is saved with a safe name, a random suffix and the extension of the detected type (e.g.
`photo_3f9a1c2b7d4e8f60.jpg`). The list of uploaded images (`atom_image_list`) offers only images.

## Smaller changes

* after saving an Atom Line, its text is shown without HTML tags right away, the same way the server renders it
  (the tags were shown until a reload before)
* saving an Atom Entity updates only the saved property on the page (all rendered properties of the same entity
  were overwritten before)
