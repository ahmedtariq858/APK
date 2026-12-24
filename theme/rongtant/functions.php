<?php
defined( 'ABSPATH' ) || exit;

define( 'RT_VER', '1.0.0' );

/** থিমের সেটিং ও ডিফল্ট মান। */
function rt_defaults() {
	return array(
		'main'     => '#b8124f',
		'sun'      => '#ffc72e',
		'note'     => 'সারা দেশে ক্যাশ অন ডেলিভারি',
		'title'    => 'শাড়ি, পাঞ্জাবি, থ্রি-পিস আর শাল',
		'text'     => 'পছন্দ করুন, ঠিকানা দিন, পণ্য হাতে পেয়ে টাকা দিন।',
		'button'   => 'কালেকশন দেখুন',
		'image'    => '',
		'fact1'    => 'ক্যাশ অন ডেলিভারি',
		'fact2'    => 'ঢাকায় ডেলিভারি ৭০ টাকা',
		'fact3'    => 'ঢাকার বাইরে ১৩০ টাকা',
		'whatsapp' => '',
		'about'    => '',
		'digits'   => true,
	);
}
function rt( $key ) {
	$d = rt_defaults();
	return get_theme_mod( 'rt_' . $key, $d[ $key ] );
}
function rt_woo() {
	return class_exists( 'WooCommerce' );
}

/** বাংলা সংখ্যা ইংরেজিতে, আর মোবাইল নম্বর 01XXXXXXXXX আকারে। */
function rt_phone( $s ) {
	$s = strtr( (string) $s, array_combine( array( '০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯' ), range( 0, 9 ) ) );
	$s = preg_replace( '/\D/', '', $s );
	return preg_replace( '/^(00)?880?(?=1\d{9}$)/', '0', $s );
}
function rt_whatsapp( $text = 'আসসালামু আলাইকুম' ) {
	$n = rt_phone( rt( 'whatsapp' ) );
	return $n ? 'https://wa.me/' . ( 0 === strpos( $n, '01' ) ? '88' : '' ) . $n . '?text=' . rawurlencode( $text ) : '';
}

add_action( 'after_setup_theme', function () {
	add_theme_support( 'title-tag' );
	add_theme_support( 'post-thumbnails' );
	add_theme_support( 'automatic-feed-links' );
	add_theme_support( 'responsive-embeds' );
	add_theme_support( 'html5', array( 'search-form', 'comment-form', 'comment-list', 'gallery', 'caption', 'style', 'script' ) );
	add_theme_support( 'custom-logo', array( 'height' => 104, 'flex-width' => true, 'flex-height' => true ) );
	add_theme_support( 'woocommerce', array( 'thumbnail_image_width' => 480, 'single_image_width' => 800 ) );
	add_theme_support( 'wc-product-gallery-lightbox' );
	add_theme_support( 'wc-product-gallery-slider' );
	register_nav_menus( array( 'top' => 'উপরের মেনু', 'foot' => 'নিচের মেনু' ) );
	$GLOBALS['content_width'] = 760;
} );

/** রঙের উজ্জ্বলতা, যাতে হালকা রঙের উপর গাঢ় লেখা বসে। */
function rt_lum( $hex ) {
	$v = array();
	foreach ( str_split( substr( $hex, 1 ), 2 ) as $c ) {
		$c   = hexdec( $c ) / 255;
		$v[] = $c <= 0.03928 ? $c / 12.92 : pow( ( $c + 0.055 ) / 1.055, 2.4 );
	}
	return 0.2126 * $v[0] + 0.7152 * $v[1] + 0.0722 * $v[2];
}
function rt_mix( $hex, $with, $part ) {
	$o = '#';
	foreach ( array( 1, 3, 5 ) as $i ) {
		$o .= sprintf( '%02x', round( hexdec( substr( $hex, $i, 2 ) ) * $part + $with * ( 1 - $part ) ) );
	}
	return $o;
}
function rt_hex( $key ) {
	$c = sanitize_hex_color( rt( $key ) );
	$c = $c ? $c : rt_defaults()[ $key ];
	return 4 === strlen( $c ) ? '#' . $c[1] . $c[1] . $c[2] . $c[2] . $c[3] . $c[3] : $c;
}
add_action( 'wp_enqueue_scripts', function () {
	wp_enqueue_style( 'rongtant', get_stylesheet_uri(), array(), RT_VER );
	$m    = rt_hex( 'main' );
	$s    = rt_hex( 'sun' );
	$dark = rt_lum( $m ) < 0.183;
	wp_add_inline_style( 'rongtant', sprintf(
		':root{--main:%s;--on:%s;--deep:%s;--link:%s;--soft:%s;--sun:%s;--onsun:%s}',
		$m, $dark ? '#fff' : '#1c1014', rt_mix( $m, 0, $dark ? 0.6 : 0.3 ), $dark ? $m : rt_mix( $m, 0, 0.4 ), rt_mix( $m, 255, 0.09 ), $s, rt_lum( $s ) < 0.183 ? '#fff' : '#1c1014'
	) );
	if ( is_singular() && comments_open() && get_option( 'thread_comments' ) ) {
		wp_enqueue_script( 'comment-reply' );
	}
} );
add_filter( 'woocommerce_enqueue_styles', '__return_empty_array' );

function rt_menu() {
	if ( has_nav_menu( 'top' ) ) {
		wp_nav_menu( array( 'theme_location' => 'top', 'container' => 'nav', 'menu_class' => 'menu', 'depth' => 1 ) );
		return;
	}
	echo '<nav aria-label="মেনু"><ul class="menu"><li><a href="' . esc_url( home_url( '/' ) ) . '">হোম</a></li>';
	if ( rt_woo() ) {
		echo '<li><a href="' . esc_url( wc_get_page_permalink( 'shop' ) ) . '">সব পণ্য</a></li>';
	}
	echo '</ul></nav>';
}

require __DIR__ . '/inc/customizer.php';
if ( rt_woo() ) {
	require __DIR__ . '/inc/shop.php';
	require __DIR__ . '/inc/checkout.php';
	require __DIR__ . '/inc/bangla.php';
	if ( is_admin() ) {
		require __DIR__ . '/inc/orders.php';
		require __DIR__ . '/inc/setup.php';
	}
} else {
	add_action( 'admin_notices', function () {
		echo '<div class="notice notice-warning"><p>Rongtant থিমের জন্য WooCommerce প্লাগইন ইনস্টল ও চালু করুন।</p></div>';
	} );
}
