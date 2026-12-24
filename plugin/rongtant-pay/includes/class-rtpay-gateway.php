<?php
defined( 'ABSPATH' ) || exit;

class RTPay_Gateway extends WC_Payment_Gateway {
	public function __construct() {
		$this->id                 = 'rtpay';
		$this->method_title       = 'বিকাশ, নগদ ও রকেট (TrxID)';
		$this->method_description = 'কাস্টমার আপনার নম্বরে টাকা পাঠিয়ে TrxID দেয়। প্লাগইন নিজে টাকা যাচাই করতে পারে না: অ্যাপ বা SMS-এর সঙ্গে TrxID ও টাকার অঙ্ক মিলিয়ে তবেই অর্ডার Processing করুন।';
		$this->has_fields         = true;
		$this->init_form_fields();
		$this->init_settings();
		$this->title       = $this->get_option( 'title' );
		$this->description = $this->get_option( 'description' );
		add_action( 'woocommerce_update_options_payment_gateways_rtpay', array( $this, 'process_admin_options' ) );
		add_action( 'woocommerce_thankyou_rtpay', array( $this, 'thankyou' ) );
	}

	public function init_form_fields() {
		$f = array(
			'enabled'     => array( 'title' => 'চালু', 'type' => 'checkbox', 'label' => 'চেকআউটে দেখান', 'default' => 'no' ),
			'title'       => array( 'title' => 'নাম', 'type' => 'text', 'default' => 'বিকাশ / নগদ / রকেট' ),
			'description' => array( 'title' => 'বাড়তি কথা', 'type' => 'textarea', 'default' => '' ),
			'mode'        => array(
				'title'       => 'কত টাকা নেবেন',
				'type'        => 'select',
				'default'     => 'full',
				'options'     => array( 'full' => 'পুরো টাকা', 'delivery' => 'শুধু ডেলিভারি চার্জ, বাকিটা পণ্য হাতে পেয়ে', 'fixed' => 'নির্দিষ্ট অগ্রিম, বাকিটা পণ্য হাতে পেয়ে' ),
				'description' => 'ডেলিভারি ফ্রি হলে "শুধু ডেলিভারি চার্জ" বাছলেও পুরো টাকা চাইবে।',
			),
			'fixed'       => array( 'title' => 'নির্দিষ্ট অগ্রিম (টাকা)', 'type' => 'number', 'default' => '200', 'custom_attributes' => array( 'min' => 1 ) ),
		);
		foreach ( rtpay_providers() as $k => $n ) {
			$f[ $k ]           = array( 'title' => $n . ' নম্বর', 'type' => 'text', 'default' => '', 'placeholder' => '01XXXXXXXXX', 'description' => 'খালি রাখলে দেখাবে না।' );
			$f[ $k . '_type' ] = array( 'title' => $n . ' অ্যাকাউন্টের ধরন', 'type' => 'select', 'default' => 'send', 'options' => array( 'send' => 'Send Money', 'payment' => 'Payment (মার্চেন্ট বা রিটেইল)', 'cashout' => 'Cash Out (এজেন্ট)' ) );
		}
		$this->form_fields = $f;
	}

	/** যে নম্বরগুলো ঠিকভাবে বসানো আছে। রকেটে শেষে একটি বাড়তি সংখ্যা থাকতে পারে। */
	public function numbers() {
		$types = array( 'send' => 'Send Money', 'payment' => 'Payment', 'cashout' => 'Cash Out' );
		$o     = array();
		foreach ( rtpay_providers() as $k => $n ) {
			$no = rtpay_phone( $this->get_option( $k ) );
			if ( preg_match( 'rocket' === $k ? '/^01[3-9]\d{8,9}$/' : '/^01[3-9]\d{8}$/', $no ) ) {
				$t       = $this->get_option( $k . '_type' );
				$o[ $k ] = array( $n, $no, isset( $types[ $t ] ) ? $types[ $t ] : $types['send'] );
			}
		}
		return $o;
	}

	public function is_available() {
		return parent::is_available() && 'BDT' === get_woocommerce_currency() && $this->numbers();
	}

	public function process_admin_options() {
		$ok = parent::process_admin_options();
		foreach ( rtpay_providers() as $k => $n ) {
			if ( '' !== trim( $this->get_option( $k ) ) && ! isset( $this->numbers()[ $k ] ) ) {
				WC_Admin_Settings::add_error( $n . ' নম্বরটি সঠিক নয়, তাই চেকআউটে দেখাবে না।' );
			}
		}
		return $ok;
	}

	/** এখন কত দিতে হবে। */
	public function advance( $total, $shipping ) {
		$total = (float) $total;
		$mode  = $this->get_option( 'mode' );
		$a     = 'delivery' === $mode ? (float) $shipping : ( 'fixed' === $mode ? (float) $this->get_option( 'fixed' ) : $total );
		return $a > 0 ? min( $total, ceil( $a ) ) : $total;
	}

	public function payment_fields() {
		$order = is_wc_endpoint_url( 'order-pay' ) ? wc_get_order( absint( get_query_var( 'order-pay' ) ) ) : null;
		$total = (float) $this->get_order_total();
		$ship  = $order ? (float) $order->get_shipping_total() + (float) $order->get_shipping_tax() : (float) WC()->cart->get_shipping_total() + (float) WC()->cart->get_shipping_tax();
		$adv   = $this->advance( $total, $ship );
		if ( $this->description ) {
			echo wp_kses_post( wpautop( $this->description ) );
		}
		echo '<p>এখন পাঠান <strong>' . wp_kses_post( wc_price( $adv ) ) . '</strong>';
		if ( $adv < $total ) {
			echo ', পণ্য হাতে পেয়ে দেবেন <strong>' . wp_kses_post( wc_price( $total - $adv ) ) . '</strong>';
		}
		echo '।</p><div class="rtpay-list" role="radiogroup" aria-label="কোথায় টাকা পাঠিয়েছেন">';
		$first = true;
		foreach ( $this->numbers() as $k => $n ) {
			printf(
				'<div class="rtpay-one"><label for="rtpay_%1$s"><input type="radio" id="rtpay_%1$s" name="rtpay_provider" value="%1$s"%2$s> %3$s <strong>%4$s</strong> <small>%5$s</small></label><button type="button" class="button" data-rtpay="%4$s">কপি</button></div>',
				esc_attr( $k ), $first ? ' checked' : '', esc_html( $n[0] ), esc_html( $n[1] ), esc_html( $n[2] )
			);
			$first = false;
		}
		echo '</div>';
		woocommerce_form_field( 'rtpay_sender', array( 'type' => 'tel', 'label' => 'যে নম্বর থেকে পাঠিয়েছেন', 'required' => true, 'placeholder' => '01XXXXXXXXX', 'class' => array( 'form-row-wide' ) ) );
		woocommerce_form_field( 'rtpay_trx', array( 'type' => 'text', 'label' => 'TrxID', 'required' => true, 'placeholder' => 'টাকা পাঠানোর পর SMS বা অ্যাপে পাবেন', 'class' => array( 'form-row-wide' ), 'custom_attributes' => array( 'autocomplete' => 'off', 'autocapitalize' => 'characters' ) ) );
	}

	private function input() {
		$o = array();
		foreach ( array( 'provider', 'sender', 'trx' ) as $k ) {
			// WooCommerce চেকআউটের nonce আগেই যাচাই করে।
			$o[ $k ] = isset( $_POST[ 'rtpay_' . $k ] ) && is_string( $_POST[ 'rtpay_' . $k ] ) ? sanitize_text_field( wp_unslash( $_POST[ 'rtpay_' . $k ] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		}
		$o['sender'] = rtpay_phone( $o['sender'] );
		$o['trx']    = rtpay_trx( $o['trx'] );
		return $o;
	}

	private function problem( $in, $order_id = 0 ) {
		if ( ! isset( $this->numbers()[ $in['provider'] ] ) ) {
			return 'কোথায় টাকা পাঠিয়েছেন, বেছে নিন।';
		}
		if ( ! preg_match( '/^01[3-9]\d{8,9}$/', $in['sender'] ) ) {
			return 'যে নম্বর থেকে টাকা পাঠিয়েছেন, সেটি সঠিকভাবে লিখুন।';
		}
		if ( ! preg_match( '/^[A-Z0-9]{8,12}$/', $in['trx'] ) ) {
			return 'TrxID সঠিক নয়। SMS বা অ্যাপ থেকে দেখে হুবহু লিখুন।';
		}
		$used = wc_get_orders( array( 'type' => 'shop_order', 'transaction_id' => $in['trx'], 'return' => 'ids', 'limit' => 2 ) );
		return array_diff( array_map( 'intval', $used ), array( (int) $order_id ) ) ? 'এই TrxID আগে একটি অর্ডারে ব্যবহার হয়েছে। ভুল মনে হলে দোকানে যোগাযোগ করুন।' : '';
	}

	public function validate_fields() {
		$e = $this->problem( $this->input(), absint( get_query_var( 'order-pay' ) ) );
		if ( $e ) {
			wc_add_notice( $e, 'error' );
		}
		return ! $e;
	}

	public function process_payment( $order_id ) {
		$order = wc_get_order( $order_id );
		$in    = $this->input();
		$e     = $this->problem( $in, $order_id );
		if ( $e ) {
			wc_add_notice( $e, 'error' );
			return array( 'result' => 'failure' );
		}
		$total = (float) $order->get_total();
		$adv   = $this->advance( $total, (float) $order->get_shipping_total() + (float) $order->get_shipping_tax() );
		$name  = rtpay_providers()[ $in['provider'] ];
		$order->set_transaction_id( $in['trx'] );
		$order->update_meta_data( '_rtpay_provider', $in['provider'] );
		$order->update_meta_data( '_rtpay_sender', $in['sender'] );
		$order->update_meta_data( '_rtpay_advance', $adv );
		$order->update_meta_data( '_rtpay_due', $total - $adv );
		$order->save();
		$order->update_status( 'on-hold', sprintf( '%s-এ %s টাকা এসেছে কি না মিলিয়ে দেখুন। TrxID: %s, পাঠিয়েছে: %s।', $name, $adv, $in['trx'], $in['sender'] ) );
		if ( WC()->cart ) {
			WC()->cart->empty_cart();
		}
		return array( 'result' => 'success', 'redirect' => $this->get_return_url( $order ) );
	}

	public function thankyou( $order_id ) {
		$order = wc_get_order( $order_id );
		if ( $order && $order->has_status( 'on-hold' ) ) {
			echo '<p>TrxID মিলিয়ে দেখে আমরা অর্ডারটি নিশ্চিত করব।</p>';
		}
	}
}
