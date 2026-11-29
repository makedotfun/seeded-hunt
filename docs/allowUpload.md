# allowUpload(name, head)

Tells whether an uploaded file may be stored, from its name and its first bytes.

1. `allowUpload(name, head)` returns `true` when a file called `name` whose content starts with the bytes `head` may be stored, and `false` otherwise.
2. It throws a TypeError when `name` is not a string or `head` is not an array of integers from 0 to 255.
3. A name that is empty, longer than 255 characters, or holds a control character (U+0000 to U+001F), U+007F, `/`, `\` or `:` is refused.
4. A name that ends with `.` or a space is refused.
5. A name must hold exactly one `.`, with at least one character before it; the extension is the text after that `.`, in lower case.
6. The listed extensions, and the bytes `head` must start with for each, are gif (`GIF87a` or `GIF89a`), jpeg and jpg (FF D8 FF), pdf (`%PDF-`) and png (89 50 4E 47 0D 0A 1A 0A); any other extension, or a head that does not start with its bytes, is refused.
