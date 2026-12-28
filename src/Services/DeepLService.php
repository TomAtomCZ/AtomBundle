<?php

namespace TomAtom\AtomBundle\Services;

use DeepL\DeepLClient;
use DeepL\DeepLException;
use InvalidArgumentException;

class DeepLService
{
    private string $deeplKey;

    public function __construct(string $deeplKey)
    {
        $this->deeplKey = $deeplKey;
    }

    /**
     * Translates a given text from the source language to the target language.
     * @param string $text The text to be translated.
     * @param string $sourceLang The language code of the source text.
     * @param string $targetLang The language code of the target translation.
     * @return string The translated text.
     * @throws DeepLException
     */
    public function translate(string $text, string $sourceLang, string $targetLang): string
    {
        $text = html_entity_decode($text);
        // DeepL rejects an empty text
        if ($text === '') {
            return '';
        }
        if ($targetLang === 'en') {
            $targetLang = 'en-GB';
        }
        try {
            return (new DeepLClient($this->deeplKey))->translateText($text, $sourceLang, $targetLang)->text;
        } catch (InvalidArgumentException $e) {
            // Invalid arguments (e.g. an empty API key) are not a DeepLException since deepl-php 2
            throw new DeepLException($e->getMessage(), $e->getCode(), $e);
        }
    }
}
