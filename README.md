# __TomAtom/AtomBundle__

### __Symfony__ Bundle for easy __front-end content editing.__

#### Dependencies:

**For Symfony 2/3/4**

* symfony/framework-standard-edition ">=2.8|~3.0|~4.0"
* stof/doctrine-extensions-bundle "~1.2"

**For Symfony 5**

* "symfony/framework-bundle": "~5.1"
* "antishov/doctrine-extensions-bundle": "^1.4"

**For Symfony 6**

* "symfony/framework-bundle": "^6"
* "stof/doctrine-extensions-bundle": "^1.9"

**For Symfony 7**

* "symfony/framework-bundle": "^7"
* "stof/doctrine-extensions-bundle": "^1.10"

**For Symfony 8** (requires PHP 8.4+)

* "symfony/framework-bundle": "^8"
* "stof/doctrine-extensions-bundle": "^1.15"

**For all**

* no JavaScript library – the frontend is plain JavaScript and the [Jodit](https://xdsoft.net/jodit/) editor is
  bundled (jQuery is __not required__ since 4.0)

### Installation:

* install [stof/doctrine-extensions-bundle -
  _Translatable_ behavior](https://github.com/stof/StofDoctrineExtensionsBundle)
  ([quick installation & config instructions](/doc/gedmo-config.md))

* install bundle

> * for Symfony __~2.8__: `composer require tomatom/atom-bundle "~1.0"`
> * for Symfony __~4.2__: `composer require tomatom/atom-bundle "~2.0"`
> * for Symfony __~5__: `composer require tomatom/atom-bundle "3.0-alpha-5"`
> * for Symfony __6.0 – 6.3__: `composer require tomatom/atom-bundle "3.1.2"`
> * for Symfony __6.4|7.4|8__: `composer require tomatom/atom-bundle "^4"` (upgrading from 3.x: see [UPGRADE-4.0.md](UPGRADE-4.0.md))

### Configuration:

**Symfony 6+**

* `bundles.php:`

```php
TomAtom\AtomBundle\TomAtomAtomBundle::class => ['all' => true],
```

* `routing.yaml:`

```yml
atom:
  resource: "@TomAtomAtomBundle/src/Controller/"
  type: attribute
```

* `framework.yaml:`

```yml
framework:
  # ...
  translator: { fallbacks: [ "%locale%" ] }
```

> __Note:__ the `twig.base_template_class` option is no longer needed – the Atom tags are compiled against Twig runtime
> services instead. The option is deprecated since Symfony 7.1, ignored by Twig 3.12+ and __removed in Symfony 8__
> (leaving it in `twig.yaml` prevents the app from booting there), so drop it when upgrading.

**Symfony < 6**

* `AppKernel.php:`

```php
new TomAtomAtomBundle\TomAtomAtomBundle(),
```

* `routing.yml:`

```yml
atom:
  resource: "@TomAtomAtomBundle/Controller/"
  type: annotation
```

* `config.yml:`

```yml
# Make sure translator is uncommented:
framework:
  translator: { fallbacks: [ "%locale%" ] }
# ...

# Twig Configuration
twig:
  base_template_class: TomAtom\AtomBundle\Twig\Template
  # ...
```

**Same for all versions**

* `security.yml:`

```yml
security:
  # ...
  # add role 'ROLE_ATOM_EDIT':
  role_hierarchy:
    ROLE_ATOM_EDIT: ROLE_USER
    ROLE_ADMIN: ROLE_ATOM_EDIT
    ROLE_SUPER_ADMIN: ROLE_ADMIN
  # ...
```

* `translation.yml:`

```yml
framework:
  # ...
  # Add enabled locales for multi language application
  enabled_locales: [ 'cs', 'en', 'de' ]
```

* `::base.html.twig` (or your base layout):

```twig
{{ render(controller('TomAtom\\AtomBundle\\Controller\\AtomController::_metasAction')) }}
```

* for drag&drop image uploading from editor, __create upload directory__: `/web/uploads/atom`

### Security:

* all requests saving data (`atom_save`, `atom_entity_save`, `atom_upload_image`) require a __CSRF token__, which is
  rendered by `_metasAction` and sent by the editor automatically. CSRF protection must be enabled (it is by default
  when sessions are enabled):

```yml
framework:
  csrf_protection: true
```

* __Atom Entities__ are signed with `kernel.secret` (`APP_SECRET`), so only the entity, method and id rendered by
  an `{% atomentity %}` tag can be saved – make sure `APP_SECRET` is set
* only __JPEG, PNG, GIF, WebP and BMP__ images can be uploaded, the type is detected from the file content and the
  file is saved with a safe name and the matching extension. It is still recommended to disable script execution
  in the upload directory on your web server

### Content Security Policy:

* if your app sends a Content Security Policy (e.g. by [NelmioSecurityBundle](https://github.com/nelmio/NelmioSecurityBundle)),
  it applies to the editor and to the content of the Atoms, for the editors and for the visitors too
* videos inserted by the editor are embedded from __YouTube__ and __Vimeo__, allow them in `frame-src` (otherwise the
  browser blocks them), together with other embeds you use, e.g. maps:

```yml
nelmio_security:
  csp:
    enforce:
      frame-src:
        - 'https://www.youtube.com'
        - 'https://www.youtube-nocookie.com' # embed codes pasted from YouTube with "privacy-enhanced mode"
        - 'https://player.vimeo.com'
        # other embeds, e.g.:
        # - 'https://www.google.com' # Google Maps
        # - 'https://frame.mapy.cz'  # Mapy.cz
```

* the editor loads nothing from a CDN, it needs only `script-src 'self'`, `style-src 'self' 'unsafe-inline'`
  (the editor and the formatting of the content – alignment, colors, font size – use inline styles),
  `img-src 'self' data:` (icons) and `connect-src 'self'` (saving and image upload)

### Usage:

* __Atoms intentionally works only in `prod` environment!__
  They are disabled in `test`, `dev` and all others, so you can always see updated changes right away.

* there are currently 3 __Atom__ types:

> * `atom` - __Atom__ with inline rich text editor ([Jodit](https://xdsoft.net/jodit/), bundled in `public/js/lib/jodit`)
>* `atomline` - __Atom Line__ for editing plaintext inside fixed html tags
>* `atomentity` - __Atom Entity__ display and update column for given entity

* if you want to use __Atom__ in your templates, add Atom tag with _unique_ identifier:
  `{% atom unique_identifier_here %}`
  and closing tag `{% endatom %}`. You can add default content between tags, which will be persisted on first load.

```twig
{% atom foo %}
    <p> I am editable! </p>
{% endatom %}
```

* in case you want to edit only text content (like headings or table cells) and don't want to use rich text editor,
  there is the __Atom Line__ tag (again with _unique_ identifier): `{% atomline unique_identifier_here %}` and closing
  `{% endatomline %}`.

```twig
<h1>
   {% atomline bar %}
       I am editable!
   {% endatomline %}
<h1>
```

* for editing other entities, there is __Atom Entity__ tag, which takes these arguments:

    * name of Bundle containing desired entity:Entity name (e.g. `AppBundle:Product` / `Product`)
    * name of method used for saving content (usually some setter)
    * entity id

* example (no need to add default value, it will be fetched by appropriate getter):

**Symfony 6+**

```twig
<div class="product-price">
   {% atomentity Product, setPrice, 123 %}{% endatomentity %}
<div>
```

**Symfony < 6**

```twig
<div class="product-price">
   {% atomentity AppBundle:Product, setPrice, 123 %}{% endatomentity %}
<div>
```

### Editable mode

* entering page with __Atoms__ in `prod` environment as user with role `ROLE_ATOM_EDIT` unlocks _editable mode_, which _
  _can be enabled or disabled__ by icon in bottom-right corner of browser screen.

### Translations:

* when switching between locales by changing `_locale` request parameter, you can easily update atoms in specified
  language.
  Also Atom Entities can be translated from frontend, if they have implemented Gedmo Translatable behavior.

### Automatic translations:

* for automatic translations, you will need a DeepL API key, which you can
  get [here](https://www.deepl.com/en/pro-api) (Free version offers 500,000 character limit / month) and put that in
  your ```.env.local```, for example:

```dotenv
DEEPL_KEY=xxxxxx
```

* they are disabled by default, you can enable them by creating ```tom_atom_atom.yaml``` in config/packages with these
  values:

```yaml
tom_atom_atom:
  automatic_translations: true
  deepl_key: '%env(DEEPL_KEY)%' # env for your DeepL API KEY
```

* automatic translations take place only when editing an Atom in your *default_locale*
* atoms will be translated for all languages in *enabled_locales*, **even if they had some values before!**