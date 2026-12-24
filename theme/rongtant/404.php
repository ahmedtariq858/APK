<?php
defined( 'ABSPATH' ) || exit;
get_header();
?>
<main id="main" class="main in"><h1>পাতাটি পাওয়া যায়নি</h1><p>লিংকটি ভুল, অথবা পণ্যটি সরানো হয়েছে।</p><a class="btn sun" href="<?php echo esc_url( rt_woo() ? wc_get_page_permalink( 'shop' ) : home_url( '/' ) ); ?>">সব পণ্য দেখুন</a></main>
<?php
get_footer();
