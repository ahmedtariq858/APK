<?php
defined( 'ABSPATH' ) || exit;

/** এই মোবাইল নম্বরের আগের বাতিল বা ফেরত অর্ডার কয়টি। */
function rt_cancelled( $order ) {
	static $seen = array();
	$ph = $order->get_billing_phone();
	if ( ! $ph ) {
		return 0;
	}
	if ( ! isset( $seen[ $ph ] ) ) {
		$seen[ $ph ] = wc_get_orders( array( 'billing_phone' => $ph, 'status' => array( 'wc-cancelled', 'wc-refunded' ), 'return' => 'ids', 'limit' => 50 ) );
	}
	return count( array_diff( $seen[ $ph ], array( $order->get_id() ) ) );
}
function rt_open( $order ) {
	return $order instanceof WC_Order && $order->has_status( array( 'pending', 'on-hold', 'processing' ) );
}

$rt_col = function ( $c ) {
	$o = array();
	foreach ( $c as $k => $v ) {
		$o[ $k ] = $v;
		if ( 'order_number' === $k ) {
			$o['rt_phone'] = 'মোবাইল';
		}
	}
	return $o;
};
$rt_cell = function ( $col, $order ) {
	if ( 'rt_phone' !== $col ) {
		return;
	}
	$order = $order instanceof WC_Order ? $order : wc_get_order( $order );
	if ( ! $order ) {
		return;
	}
	echo esc_html( $order->get_billing_phone() );
	$n = rt_open( $order ) ? rt_cancelled( $order ) : 0;
	if ( $n ) {
		echo '<br><strong style="color:#b32d2e">আগে বাতিল: ' . esc_html( $n ) . 'টি</strong>';
	}
};
// নতুন (HPOS) ও পুরোনো, দুই ধরনের অর্ডার তালিকা।
add_filter( 'manage_woocommerce_page_wc-orders_columns', $rt_col, 20 );
add_action( 'manage_woocommerce_page_wc-orders_custom_column', $rt_cell, 20, 2 );
add_filter( 'manage_edit-shop_order_columns', $rt_col, 20 );
add_action( 'manage_shop_order_posts_custom_column', $rt_cell, 20, 2 );

add_action( 'woocommerce_admin_order_data_after_billing_address', function ( $order ) {
	$n = rt_open( $order ) ? rt_cancelled( $order ) : 0;
	if ( $n ) {
		echo '<p style="color:#b32d2e"><strong>সতর্কতা: এই নম্বরের আগের ' . esc_html( $n ) . 'টি অর্ডার বাতিল বা ফেরত হয়েছে। পাঠানোর আগে ফোন করে নিশ্চিত হোন।</strong></p>';
	}
} );
