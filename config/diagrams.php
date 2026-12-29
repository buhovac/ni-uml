<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Maximum Document Size
    |--------------------------------------------------------------------------
    |
    | The largest request body, in bytes, accepted when a diagram document is
    | created or saved. Larger requests are rejected with 413. PHP's own
    | "post_max_size" must be at least this large.
    |
    */

    'max_document_bytes' => 2 * 1024 * 1024,

];
