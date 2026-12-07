/**
 * @description Atom frontend functionality in plain JavaScript, no jQuery or other library is needed
 * (rich text editing is provided by Jodit, https://xdsoft.net/jodit/)
 */
(function () {
    'use strict';

    // Runs only once, even if _metasAction is rendered more times on the page
    if (window.tomAtomAtomInitialized) {
        return;
    }
    window.tomAtomAtomInitialized = true;

    function onReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback);
        } else {
            callback();
        }
    }

    onReady(function () {
        const
            body = document.body,
            atoms = Array.prototype.slice.call(document.querySelectorAll('.atom')),
            atomLines = Array.prototype.slice.call(document.querySelectorAll('.atomline')),
            atomEntities = Array.prototype.slice.call(document.querySelectorAll('.atomentity')),
            atomConfig = document.getElementById('atom-config'),
            atomEntityConfig = document.getElementById('atom-entity-config'),
            saveUrl = configValue(atomConfig, 'data-save-url'),
            entitySaveUrl = configValue(atomEntityConfig, 'data-save-url'),
            toggleUrl = configValue(atomConfig, 'data-toggle-editable'),
            // CSRF token required by the save and upload routes
            csrfToken = configValue(atomConfig, 'data-csrf-token'),
            atomsEditable = isAtomsEnabled();

        if (atomsEditable) {
            // Atoms (rich text editor)
            if (typeof Jodit === 'undefined') {
                console.error('Atom: the Jodit editor is not loaded, Atoms cannot be edited.');
            } else {
                initAtomEditors();
            }

            // AtomLines
            atomLines.forEach(function (atomLine) {
                highlightOnHover(atomLine, '4px dashed #ff8000', ['mouseleave', 'focus']);

                atomLine.addEventListener('click', function (e) {
                    e.preventDefault();
                    const atomLineId = atomLine.id;

                    openTextEditor('atom-line-editor', 'Edit text', atomLine.innerHTML.trim(), function (content) {
                        save(saveUrl, {editorID: atomLineId, editabledata: content, atomType: 'atomline'}).then(function (responseData) {
                            if (!responseData) {
                                return;
                            }
                            // The server renders AtomLines without tags (strip_tags), show the same text now.
                            // Parsed in a <template>, so nothing from the content is loaded or executed.
                            const parsed = document.createElement('template');
                            parsed.innerHTML = content;
                            const text = parsed.content.textContent;
                            // The same AtomLine can be rendered more times on the page
                            document.querySelectorAll('span.atomline').forEach(function (element) {
                                if (element.id === atomLineId) {
                                    element.textContent = text;
                                }
                            });
                        });
                    });
                });
            });

            // AtomEntities
            atomEntities.forEach(function (atomEntity) {
                highlightOnHover(atomEntity, '4px dashed red', ['mouseleave', 'focus']);

                atomEntity.addEventListener('click', function (e) {
                    // The AtomEntity may be inside a link
                    e.preventDefault();
                    const
                        entity = atomEntity.getAttribute('data-atom-entity'),
                        method = atomEntity.getAttribute('data-atom-method'),
                        id = atomEntity.getAttribute('data-atom-id'),
                        signature = atomEntity.getAttribute('data-atom-signature');

                    openTextEditor('atom-entity-editor', 'Edit property', atomEntity.innerHTML.trim(), function (content) {
                        save(entitySaveUrl, {
                            entity: entity,
                            method: method,
                            id: id,
                            signature: signature,
                            content: content
                        }).then(function (responseData) {
                            if (!responseData) {
                                return;
                            }
                            // Updated content from the getter (the setter may transform it), on every place
                            // the same property of the same entity is rendered. Other values than text and
                            // numbers (null, false, arrays, objects) are shown as empty, as jQuery did.
                            const value = responseData.content,
                                updatedContent = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
                            document.querySelectorAll('div.atomentity').forEach(function (element) {
                                if (element.getAttribute('data-atom-entity') === entity
                                    && element.getAttribute('data-atom-id') === id
                                    && element.getAttribute('data-atom-method') === method) {
                                    element.innerHTML = updatedContent;
                                }
                            });
                        });
                    });
                });
            });
        }

        // Atoms Toggle
        const toggleBtn = document.createElement('div');
        toggleBtn.id = 'atom-toggle-btn';
        toggleBtn.className = 'atoms-' + (atomsEditable ? 'enabled' : 'disabled');
        toggleBtn.title = 'Toggle Atoms';
        toggleBtn.addEventListener('click', function () {
            postForm(toggleUrl, {enabled: isAtomsEnabled()}).then(function (res) {
                if (res.ok && res.data && res.data.status === 'ok') {
                    window.localStorage.setItem('atoms_enabled', JSON.stringify(res.data.details));
                }
            }).catch(function () {
                // The page is reloaded anyway
            }).then(function () {
                window.location.reload();
            });
        });
        body.appendChild(toggleBtn);


        function configValue(config, attribute) {
            return (config && config.getAttribute(attribute)) || '';
        }

        function isAtomsEnabled() {
            try {
                return !!JSON.parse(window.localStorage.getItem('atoms_enabled'));
            } catch (e) {
                return false;
            }
        }

        function highlightOnHover(element, outline, hideOn) {
            element.addEventListener('mouseenter', function () {
                element.style.outline = outline;
            });
            hideOn.forEach(function (eventName) {
                element.addEventListener(eventName, function () {
                    element.style.outline = '0';
                });
            });
        }

        function removeById(id) {
            const element = document.getElementById(id);
            if (element) {
                element.remove();
            }
        }

        /**
         * Opens the plain text editor of an AtomLine or an AtomEntity, onSave gets the new value
         */
        function openTextEditor(editorId, title, value, onSave) {
            removeById(editorId + '-body');

            const editorBody = document.createElement('div');
            editorBody.id = editorId + '-body';
            editorBody.innerHTML = '<h3></h3><input type="text" id="' + editorId + '"><div><div id="' + editorId + '-cancel-btn">Cancel</div><div id="' + editorId + '-send-btn">Save</div></div>';
            editorBody.querySelector('h3').textContent = title;

            const input = editorBody.querySelector('input');
            input.value = value;

            editorBody.querySelector('#' + editorId + '-cancel-btn').addEventListener('click', function () {
                editorBody.remove();
            });
            editorBody.querySelector('#' + editorId + '-send-btn').addEventListener('click', function () {
                const content = input.value;
                editorBody.remove();
                onSave(content);
            });

            body.appendChild(editorBody);
        }

        /**
         * Shows the "Saving ..." message (no type), or the result of a save ("ok" or "error")
         */
        function showSaveMsg(type, details) {
            document.querySelectorAll('div.ckeditor-save-msg').forEach(function (element) {
                element.remove();
            });
            let typeClass,
                typeMsg;

            switch (type) {
                case 'ok':
                    typeClass = 'ckeditor-save-msg-ok';
                    typeMsg = 'Saved!';
                    break;
                case 'error':
                    typeClass = 'ckeditor-save-msg-err';
                    typeMsg = 'Error!';
                    break;
                default:
                    typeClass = 'ckeditor-save-msg-saving';
                    typeMsg = 'Saving ...';
                    break;
            }
            // Add details to the message
            if (details) {
                typeMsg += ' (' + details + ')';
            }

            const msg = document.createElement('div'),
                shownAt = Date.now();
            msg.className = 'ckeditor-save-msg ' + typeClass;
            // textContent, the details come from the server and must not be interpreted as HTML
            msg.textContent = typeMsg;
            // Hidden by a click, or when the mouse moves over it. The message may appear right under the mouse
            // (e.g. above the sticky toolbar of the editor), so the mouse is ignored for a moment, otherwise
            // the result would disappear before it could be read.
            ['click', 'mouseenter', 'mousemove'].forEach(function (eventName) {
                msg.addEventListener(eventName, function (e) {
                    if (e.type === 'click' || Date.now() - shownAt > 1000) {
                        hideSaveMsg(msg);
                    }
                });
            });
            body.insertBefore(msg, body.firstChild);
        }

        function hideSaveMsg(msg) {
            if (msg.classList.contains('ckeditor-save-msg-hiding')) {
                return;
            }
            // Fades out by the CSS transition
            msg.classList.add('ckeditor-save-msg-hiding');
            setTimeout(function () {
                msg.remove();
            }, 400);
        }

        /**
         * Sends a request, resolves with {ok, data}: ok is false for HTTP error statuses, data is the parsed JSON
         * response or undefined if the response is not JSON. Rejects only on network errors.
         */
        function sendRequest(url, options) {
            options = options || {};
            const headers = {'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json'};
            Object.keys(options.headers || {}).forEach(function (name) {
                headers[name] = options.headers[name];
            });

            return fetch(url, {
                method: options.method || 'GET',
                body: options.body,
                cache: options.cache || 'default',
                credentials: 'same-origin',
                headers: headers
            }).then(function (response) {
                return response.text().then(function (text) {
                    let data;
                    try {
                        data = JSON.parse(text);
                    } catch (e) {
                        data = undefined;
                    }
                    return {ok: response.ok, data: data};
                });
            });
        }

        /**
         * POSTs the data as a form (application/x-www-form-urlencoded) with the CSRF token
         */
        function postForm(url, data) {
            const params = new URLSearchParams();
            Object.keys(data).forEach(function (name) {
                const value = data[name];
                params.append(name, value === null || value === undefined ? '' : String(value));
            });

            return sendRequest(url, {
                method: 'POST',
                body: params,
                headers: {'X-CSRF-Token': csrfToken}
            });
        }

        /**
         * Saves the data and shows the progress and the result, resolves with the response data if the save
         * succeeded, otherwise with null
         */
        function save(url, data) {
            showSaveMsg();

            return postForm(url, data).then(function (res) {
                const responseData = res.data || {status: 'error'};
                if (res.ok && responseData.status === 'ok') {
                    showSaveMsg('ok', responseData.details);
                    return responseData;
                }
                // Errors have details too, e.g. an invalid CSRF token
                showSaveMsg('error', responseData.details);
                return null;
            }, function () {
                showSaveMsg('error');
                return null;
            });
        }


        /**
         * Turns every Atom into an inline Jodit editor. The editor is created lazily, the first time the
         * mouse enters the Atom (or on click on touch devices), so pages with many Atoms stay fast.
         */
        function initAtomEditors() {
            const
                uploadUrl = configValue(atomConfig, 'data-image-upload-url'),
                imageListUrl = configValue(atomConfig, 'data-image-list-url'),
                // Same image types as the original CKEditor uploadimage plugin, plus WebP
                uploadableImageTypes = /^image\/(jpeg|png|gif|bmp|webp)$/i,
                language = resolveLanguage(configValue(atomConfig, 'data-locale')),
                editors = new WeakMap(),
                translations = {
                    cs_cz: {
                        'Save (Ctrl+S)': 'Uložit (Ctrl+S)',
                        'Uploaded images': 'Nahrané obrázky',
                        'Loading...': 'Načítání...',
                        'No images have been uploaded yet': 'Zatím nebyly nahrány žádné obrázky',
                        'Images could not be loaded': 'Obrázky se nepodařilo načíst',
                        'Only JPEG, PNG, GIF, BMP and WebP images can be uploaded': 'Nahrát lze pouze obrázky JPEG, PNG, GIF, BMP a WebP',
                        'Upload failed': 'Nahrání se nezdařilo',
                        'Paragraph': 'Odstavec'
                    }
                };

            // Jodit translates only Heading 1 - 4, Heading 5 and 6 are made from "Heading 1" of the language
            const headingOne = (Jodit.lang[language] || {})['Heading 1'];
            if (typeof headingOne === 'string' && headingOne.indexOf('1') !== -1) {
                translations[language] = translations[language] || {};
                ['5', '6'].forEach(function (level) {
                    translations[language]['Heading ' + level] = headingOne.replace('1', level);
                });
            }

            const videoToolbar = Jodit.atom(Jodit.defaultOptions.popup.iframe.map(function (button) {
                return button && button.name === 'replace'
                    ? Object.assign({}, button, {popup: withoutVideoUpload(button.popup)})
                    : button;
            }));

            /**
             * The video tabs (the video button and "Replace" of a selected video) start with a video file upload,
             * but only images can be uploaded, so they offer only the link (YouTube, Vimeo) and the embed code
             */
            function withoutVideoUpload(popup) {
                return function (jodit) {
                    const uploader = jodit.o.uploader,
                        showTab = uploader.showTabInFileSelector;
                    uploader.showTabInFileSelector = false;
                    try {
                        return popup.apply(this, arguments);
                    } finally {
                        uploader.showTabInFileSelector = showTab;
                    }
                };
            }

            atoms.forEach(function (atom) {
                // Show Atom on mouseover
                atom.addEventListener('mouseenter', function () {
                    getEditor(atom);
                    if (!atom.classList.contains('atom-editing')) {
                        atom.style.outline = '4px dashed #009999';
                    }
                });
                ['mouseleave', 'focusin'].forEach(function (eventName) {
                    atom.addEventListener(eventName, function () {
                        atom.style.outline = '0';
                    });
                });
                atom.addEventListener('click', function () {
                    removeById('atom-line-editor-body');
                    // Touch devices may not fire mouseenter before the click
                    if (!editors.has(atom)) {
                        getEditor(atom).s.focus();
                    }
                });
            });

            function getEditor(element) {
                let editor = editors.get(element);
                if (!editor) {
                    editor = createEditor(element);
                    editors.set(element, editor);
                }
                return editor;
            }

            function createEditor(element) {
                const editor = Jodit.make(element, {
                    // Edit the Atom in place, the page styles stay applied to the content
                    inline: true,
                    language: language,
                    i18n: translations,
                    toolbarAdaptive: false,
                    toolbarSticky: true,
                    statusbar: false,
                    // Plain textarea for the HTML source and no beautifier: nothing is downloaded from a CDN
                    sourceEditor: 'area',
                    beautifyHTML: false,
                    // Jodit removes all iframes except YouTube and Vimeo videos (and sandboxes the rest), so e.g.
                    // embedded maps would be lost on save. Keep them, as CKEditor did.
                    cleanHTML: {
                        denyTags: 'script,object,embed',
                        sandboxIframesInContent: false,
                        // Keep icons as they are, e.g. <i class="fa fa-phone"></i>: neither remove the empty elements
                        // (CKEditor removed them too) nor replace <i> by <em> (and <b> by <strong>)
                        removeEmptyElements: false,
                        replaceOldTags: false
                    },
                    // Spell checking of the browser (underlines typos in the language of the page)
                    spellcheck: true,
                    controls: {
                        // Heading 1 - 6 as in CKEditor (Jodit offers only Heading 1 - 4)
                        paragraph: {
                            list: {
                                p: 'Paragraph',
                                h1: 'Heading 1',
                                h2: 'Heading 2',
                                h3: 'Heading 3',
                                h4: 'Heading 4',
                                h5: 'Heading 5',
                                h6: 'Heading 6',
                                blockquote: 'Quote',
                                pre: 'Code'
                            }
                        },
                        video: {
                            popup: withoutVideoUpload(Jodit.defaultOptions.controls.video.popup)
                        }
                    },
                    popup: {
                        // Toolbar of a selected link without "Insert file", which uploads to the image upload route
                        // (only images can be uploaded), a link to a file can be made by "Edit link".
                        // Jodit.atom: Jodit would merge a shorter array with its default by index.
                        a: Jodit.atom(Jodit.defaultOptions.popup.a.filter(function (button) {
                            return (typeof button === 'string' ? button : button && button.name) !== 'file';
                        })),
                        // Toolbar of a selected video, its "Replace" opens the same tabs as the video button
                        jodit: videoToolbar,
                        iframe: videoToolbar,
                        'jodit-media': videoToolbar
                    },
                    // Insert images in their natural size (as CKEditor did)
                    imageDefaultWidth: null,
                    // YouTube (and Vimeo) embedding via the built-in "video" button
                    video: {
                        defaultWidth: 640,
                        defaultHeight: 480
                    },
                    // Drag & drop, paste and the "Upload" tab of the image button go to the existing upload route
                    uploader: {
                        url: uploadUrl,
                        filesVariableName: function () {
                            return 'upload';
                        },
                        // The route accepts a single file in the "upload" field, so each file is sent separately
                        customUploadFunction: function (formData, showProgress) {
                            const errors = [];
                            const images = formData.getAll('upload').filter(function (file) {
                                if (file && uploadableImageTypes.test(file.type)) {
                                    return true;
                                }
                                errors.push((file && file.name ? file.name + ': ' : '') + editor.i18n('Only JPEG, PNG, GIF, BMP and WebP images can be uploaded'));
                                return false;
                            });

                            showProgress(10);
                            return Promise.all(images.map(function (file) {
                                return uploadImage(editor, file);
                            })).then(function (results) {
                                showProgress(100);
                                const urls = [];
                                results.forEach(function (result) {
                                    if (result.url) {
                                        urls.push(result.url);
                                    } else {
                                        errors.push(result.error);
                                    }
                                });
                                return {urls: urls, errors: errors};
                            });
                        },
                        isSuccess: function (resp) {
                            return resp.urls.length > 0;
                        },
                        getMessage: function (resp) {
                            return resp.errors.join('\n') || editor.i18n('Upload failed');
                        },
                        process: function (resp) {
                            if (resp.errors.length) {
                                editor.message.error(resp.errors.join('\n'), 6000);
                            }
                            return {
                                baseurl: '',
                                path: '',
                                files: resp.urls,
                                isImages: resp.urls.map(function () {
                                    return true;
                                }),
                                error: 0,
                                msg: ''
                            };
                        }
                    },
                    buttons: [
                        {
                            name: 'atomSave',
                            icon: 'save',
                            tooltip: 'Save (Ctrl+S)',
                            mode: Jodit.constants.MODE_SPLIT, // Enabled in the HTML source view too
                            exec: function (jodit) {
                                saveAtom(jodit);
                            }
                        },
                        '|',
                        'undo', 'redo', '|',
                        'paragraph', 'bold', 'italic', 'underline', 'strikethrough', 'superscript', 'subscript', 'eraser', '|',
                        'ul', 'ol', 'outdent', 'indent', 'align', '|',
                        'font', 'fontsize', 'brush', '|',
                        'link', 'image',
                        {
                            name: 'atomImages',
                            icon: 'folder',
                            tooltip: 'Uploaded images',
                            exec: function (jodit) {
                                openImageBrowser(jodit);
                            }
                        },
                        'video', 'table', 'hr', 'symbols', '|',
                        'find', 'source'
                    ]
                });

                editor.registerCommand('atomSave', {
                    exec: function () {
                        saveAtom(editor);
                        return false; // Prevents the browser "Save page" dialog
                    },
                    hotkeys: ['ctrl+s', 'cmd+s']
                });

                // The hotkey does not work in the HTML source view, the browser would offer to save the page there
                element.addEventListener('keydown', function (e) {
                    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key || '').toLowerCase() === 's'
                        && editor.getRealMode() !== Jodit.constants.MODE_WYSIWYG) {
                        e.preventDefault();
                        saveAtom(editor);
                    }
                });

                // Only the Atom that is being edited shows its toolbar
                editor.e.on('focus', function () {
                    atoms.forEach(function (atom) {
                        if (atom !== element) {
                            atom.classList.remove('atom-editing');
                        }
                    });
                    element.classList.add('atom-editing');
                    element.style.outline = '0';
                });

                return editor;
            }

            /**
             * Sends one image to the existing upload route (file in the "upload" field, as CKEditor did)
             */
            function uploadImage(editor, file) {
                const data = new FormData();
                data.append('upload', file, file.name);

                return sendRequest(uploadUrl, {
                    method: 'POST',
                    body: data,
                    headers: {'X-CSRF-Token': csrfToken}
                }).then(function (res) {
                    const result = res.data;
                    if (result && Number(result.uploaded) === 1 && result.url) {
                        return {url: result.url};
                    }
                    return {error: file.name + ': ' + ((result && result.error && result.error.message) || editor.i18n('Upload failed'))};
                }).catch(function () {
                    return {error: file.name + ': ' + editor.i18n('Upload failed')};
                });
            }

            function saveAtom(editor) {
                // Make sure changes made in the HTML source view are synchronized
                if (editor.getRealMode() !== Jodit.constants.MODE_WYSIWYG) {
                    editor.setMode(Jodit.constants.MODE_WYSIWYG);
                }

                save(saveUrl, {
                    editorID: editor.element.id,
                    editabledata: editor.value
                });
            }

            /**
             * Lets the user pick one of the already uploaded images (replacement of the CKEditor imagebrowser plugin)
             */
            function openImageBrowser(editor) {
                let pickedImage = null;

                editor.s.save();

                const dialog = editor.dlg({closeOnClickOverlay: true}),
                    grid = document.createElement('div');

                grid.className = 'atom-image-browser';
                grid.textContent = editor.i18n('Loading...');

                dialog.e.on(dialog, 'afterClose', function () {
                    editor.s.restore();
                    if (pickedImage) {
                        editor.s.insertImage(pickedImage, null, editor.o.imageDefaultWidth);
                    }
                });

                dialog.setHeader(editor.i18n('Uploaded images'));
                dialog.setContent(grid);
                dialog.setSize(Math.min(800, window.innerWidth - 32), Math.min(560, window.innerHeight - 32));
                dialog.open(true, true); // destroy after close, modal

                sendRequest(imageListUrl, {cache: 'no-store'}).then(function (res) {
                    if (!res.ok || res.data === undefined) {
                        throw new Error('The image list could not be loaded');
                    }

                    grid.textContent = '';
                    const images = Array.isArray(res.data) ? res.data.filter(function (item) {
                        return item && typeof item.image === 'string' && item.image !== '';
                    }) : [];

                    if (!images.length) {
                        grid.textContent = editor.i18n('No images have been uploaded yet');
                        return;
                    }

                    images.forEach(function (item) {
                        const
                            button = document.createElement('button'),
                            image = document.createElement('img');

                        button.type = 'button';
                        button.className = 'atom-image-browser__item';
                        button.title = item.image.split('/').pop();
                        image.alt = '';
                        image.loading = 'lazy';
                        image.src = item.image;
                        button.appendChild(image);
                        button.addEventListener('click', function () {
                            pickedImage = item.image;
                            dialog.close();
                        });
                        grid.appendChild(button);
                    });
                }).catch(function () {
                    grid.textContent = editor.i18n('Images could not be loaded');
                });
            }

            /**
             * Maps the request locale (e.g. "cs") to a Jodit language key (e.g. "cs_cz")
             */
            function resolveLanguage(locale) {
                const languages = Jodit.lang || {},
                    normalized = String(locale || '').toLowerCase().replace('-', '_'),
                    short = normalized.split('_')[0];

                if (normalized && languages[normalized]) {
                    return normalized;
                }
                if (short && languages[short]) {
                    return short;
                }
                const match = short ? Object.keys(languages).filter(function (key) {
                    return key.indexOf(short + '_') === 0;
                })[0] : null;

                return match || 'en';
            }
        }
    });
})();
