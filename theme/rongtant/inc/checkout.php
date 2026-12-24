<?php
defined( 'ABSPATH' ) || exit;

/** ছোট ফর্ম শুধু তখনই, যখন দোকান কেবল বাংলাদেশে বিক্রি করে। */
function rt_short() {
	return array( 'BD' ) === array_keys( WC()->countries->get_allowed_countries() );
}
add_filter( 'body_class', function ( $c ) {
	if ( rt_short() ) {
		$c[] = 'rt-short';
	}
	return $c;
} );

add_filter( 'woocommerce_checkout_fields', function ( $f ) {
	if ( ! rt_short() ) {
		return $f;
	}
	$b = &$f['billing'];
	foreach ( array( 'billing_last_name', 'billing_company', 'billing_address_2', 'billing_city', 'billing_postcode' ) as $k ) {
		unset( $b[ $k ] );
	}
	$set = array(
		'billing_first_name' => array( 'নাম', '', 10, true ),
		'billing_phone'      => array( 'মোবাইল নম্বর', '01XXXXXXXXX', 20, true ),
		'billing_state'      => array( 'জেলা', '', 30, true ),
		'billing_address_1'  => array( 'পুরো ঠিকানা', 'বাসা, রোড, এলাকা, থানা', 40, true ),
		'billing_email'      => array( 'ইমেইল', '', 50, false ),
	);
	foreach ( $set as $k => $v ) {
		$b[ $k ]                = isset( $b[ $k ] ) ? $b[ $k ] : array();
		$b[ $k ]['label']       = $v[0];
		$b[ $k ]['placeholder'] = $v[1];
		$b[ $k ]['priority']    = $v[2];
		$b[ $k ]['required']    = $v[3];
		$b[ $k ]['class']       = array_merge( array( 'form-row-wide' ), in_array( $k, array( 'billing_state', 'billing_address_1' ), true ) ? array( 'address-field', 'update_totals_on_change' ) : array() );
	}
	$b['billing_phone']['validate'] = array(); // বাংলা সংখ্যাও চলে, যাচাই নিচে।
	if ( isset( $f['order']['order_comments'] ) ) {
		$f['order']['order_comments']['label']       = 'অর্ডার নিয়ে কিছু বলার থাকলে';
		$f['order']['order_comments']['placeholder'] = '';
	}
	return $f;
}, 20 );

/** চেকআউটের JS দেশের নিয়ম থেকে লেবেল আবার বসায়, তাই সেখানেও একই মান। */
add_filter( 'woocommerce_get_country_locale', function ( $l ) {
	$l['BD'] = array_replace_recursive( isset( $l['BD'] ) ? $l['BD'] : array(), array(
		'first_name' => array( 'label' => 'নাম', 'priority' => 10 ),
		'state'      => array( 'label' => 'জেলা', 'required' => true, 'priority' => 30 ),
		'address_1'  => array( 'label' => 'পুরো ঠিকানা', 'placeholder' => 'বাসা, রোড, এলাকা, থানা', 'priority' => 40 ),
		'city'       => array( 'required' => false ),
		'phone'      => array( 'label' => 'মোবাইল নম্বর', 'placeholder' => '01XXXXXXXXX', 'required' => true, 'priority' => 20 ),
	) );
	return $l;
} );
/** একটাই ঠিকানা: WooCommerce সেটি শিপিং ঠিকানাতেও কপি করে রাখে, কুরিয়ার প্লাগইনের জন্য। */
$rt_dest = function ( $v ) {
	return did_action( 'woocommerce_init' ) && rt_short() ? 'billing_only' : $v;
};
add_filter( 'option_woocommerce_ship_to_destination', $rt_dest );
add_filter( 'default_option_woocommerce_ship_to_destination', $rt_dest );
add_filter( 'default_checkout_billing_country', function ( $v ) {
	return rt_short() ? 'BD' : $v;
} );
add_filter( 'default_checkout_billing_state', function ( $v ) {
	return is_user_logged_in() ? $v : ( WC()->customer && WC()->customer->get_billing_state() ? WC()->customer->get_billing_state() : '' );
} );

add_filter( 'woocommerce_checkout_posted_data', function ( $d ) {
	if ( rt_short() ) {
		foreach ( array( 'billing_phone', 'shipping_phone' ) as $k ) {
			if ( ! empty( $d[ $k ] ) ) {
				$d[ $k ] = rt_phone( $d[ $k ] );
			}
		}
	}
	return $d;
} );
add_action( 'woocommerce_after_checkout_validation', function ( $d, $errors ) {
	if ( rt_short() && ! empty( $d['billing_phone'] ) && ! preg_match( '/^01[3-9]\d{8}$/', $d['billing_phone'] ) ) {
		$errors->add( 'billing_phone_validation', 'সঠিক ১১ সংখ্যার মোবাইল নম্বর লিখুন।', array( 'id' => 'billing_phone' ) );
	}
}, 10, 2 );
add_filter( 'woocommerce_order_button_text', function () {
	return 'অর্ডার নিশ্চিত করুন';
} );
