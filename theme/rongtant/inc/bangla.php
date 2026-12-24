<?php
defined( 'ABSPATH' ) || exit;

function rt_digits( $s ) {
	return rt( 'digits' ) ? strtr( (string) $s, array( '০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯' ) ) : (string) $s;
}
function rt_front() {
	return ( ! is_admin() || wp_doing_ajax() ) && ! ( defined( 'REST_REQUEST' ) && REST_REQUEST );
}
add_filter( 'formatted_woocommerce_price', function ( $p ) {
	return rt_front() ? rt_digits( $p ) : $p;
} );
add_filter( 'woocommerce_currency_symbol', function ( $s, $c ) {
	return 'BDT' === $c && rt_front() ? 'টাকা' : $s;
}, 10, 2 );

add_filter( 'woocommerce_get_availability_text', 'rt_digits' );

/** অনুবাদ না থাকলে কাস্টমারের চোখে পড়া WooCommerce লেখাগুলো বাংলায়। */
$rt_text = function ( $t, $text ) {
	static $m = null;
	if ( $t !== $text || ! rt_front() ) {
		return $t;
	}
	if ( null === $m ) {
		$m = require __DIR__ . '/strings.php';
	}
	return isset( $m[ $text ] ) ? $m[ $text ] : $t;
};
add_filter( 'gettext_woocommerce', $rt_text, 10, 2 );
add_filter( 'gettext_with_context_woocommerce', $rt_text, 10, 2 );
add_filter( 'ngettext_woocommerce', function ( $t, $one, $many, $n ) {
	$m = array(
		'%s has been added to your cart.' => '%s ব্যাগে রাখা হয়েছে।',
		'Category:'                       => 'ক্যাটাগরি:',
		'Tag:'                            => 'ট্যাগ:',
		'Showing all %d result'           => 'মোট %dটি পণ্য',
	);
	return rt_front() && ( $t === $one || $t === $many ) && isset( $m[ $one ] ) ? $m[ $one ] : $t;
}, 10, 4 );
add_filter( 'ngettext_with_context_woocommerce', function ( $t, $one, $many, $n ) {
	return rt_front() && ( $t === $one || $t === $many ) && 0 === strpos( $one, 'Showing %1$d' ) ? 'মোট %3$dটির মধ্যে %1$d–%2$d' : $t;
}, 10, 4 );

add_filter( 'woocommerce_states', function ( $s ) {
	if ( rt_front() && isset( $s['BD'] ) ) {
		$bn = require __DIR__ . '/districts.php';
		$s['BD'] = array_replace( $s['BD'], array_intersect_key( $bn, $s['BD'] ) );
		asort( $s['BD'] );
	}
	return $s;
} );
