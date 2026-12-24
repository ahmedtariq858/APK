<?php
/**
 * Plugin Name: Rongtant Pay: বিকাশ, নগদ ও রকেট TrxID
 * Description: কাস্টমার নিজে টাকা পাঠিয়ে TrxID দেয়, দোকানদার মিলিয়ে অর্ডার নিশ্চিত করেন। পুরো দাম বা শুধু অগ্রিম নেওয়া যায়।
 * Version: 1.0.0
 * Requires at least: 6.5
 * Requires PHP: 7.4
 * Requires Plugins: woocommerce
 * License: GPL-2.0-or-later
 * Text Domain: rongtant-pay
 */
defined( 'ABSPATH' ) || exit;

add_action( 'before_woocommerce_init', function () {
	if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
		\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', __FILE__, true );
		// ব্লক চেকআউটে চলে না, [woocommerce_checkout] শর্টকোড লাগে।
		\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', __FILE__, false );
	}
} );

function rtpay_providers() {
	return array( 'bkash' => 'বিকাশ', 'nagad' => 'নগদ', 'rocket' => 'রকেট' );
}
/** বাংলা সংখ্যা ইংরেজিতে। */
function rtpay_en( $s ) {
	return strtr( (string) $s, array_combine( array( '০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯' ), range( 0, 9 ) ) );
}
function rtpay_phone( $s ) {
	return preg_replace( '/^(00)?880?(?=1\d{9})/', '0', preg_replace( '/\D/', '', rtpay_en( $s ) ) );
}
function rtpay_trx( $s ) {
	return strtoupper( preg_replace( '/\s+/', '', rtpay_en( $s ) ) );
}

add_action( 'plugins_loaded', function () {
	if ( ! class_exists( 'WC_Payment_Gateway' ) ) {
		return;
	}
	require __DIR__ . '/includes/class-rtpay-gateway.php';
	require __DIR__ . '/includes/orders.php';
	add_filter( 'woocommerce_payment_gateways', function ( $g ) {
		$g[] = 'RTPay_Gateway';
		return $g;
	} );
} );
add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), function ( $l ) {
	array_unshift( $l, '<a href="' . esc_url( admin_url( 'admin.php?page=wc-settings&tab=checkout&section=rtpay' ) ) . '">সেটিং</a>' );
	return $l;
} );
