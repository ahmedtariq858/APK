<?php
defined( 'ABSPATH' ) || exit;

function rtpay_is( $order ) {
	return $order instanceof WC_Order && 'rtpay' === $order->get_payment_method() && $order->get_transaction_id();
}
function rtpay_name( $order ) {
	$p = rtpay_providers();
	$k = $order->get_meta( '_rtpay_provider' );
	return isset( $p[ $k ] ) ? $p[ $k ] : '';
}

/** কাস্টমারের অর্ডার পাতা ও ইমেইলে TrxID, অগ্রিম আর বাকি। */
add_filter( 'woocommerce_get_order_item_totals', function ( $rows, $order ) {
	if ( ! rtpay_is( $order ) ) {
		return $rows;
	}
	$rows['rtpay_trx'] = array( 'label' => rtpay_name( $order ) . ' TrxID:', 'value' => esc_html( $order->get_transaction_id() ) );
	if ( (float) $order->get_meta( '_rtpay_due' ) > 0 ) {
		$c                 = array( 'currency' => $order->get_currency() );
		$rows['rtpay_adv'] = array( 'label' => 'অগ্রিম:', 'value' => wc_price( $order->get_meta( '_rtpay_advance' ), $c ) );
		$rows['rtpay_due'] = array( 'label' => 'পণ্য হাতে পেয়ে দেবেন:', 'value' => wc_price( $order->get_meta( '_rtpay_due' ), $c ) );
	}
	return $rows;
}, 10, 2 );

add_action( 'woocommerce_admin_order_data_after_billing_address', function ( $order ) {
	if ( ! rtpay_is( $order ) ) {
		return;
	}
	$c = array( 'currency' => $order->get_currency() );
	echo '<div style="border:1px solid #c3c4c7;padding:4px 12px;margin-top:12px"><p><strong>' . esc_html( rtpay_name( $order ) ) . '</strong><br>TrxID: <code>' . esc_html( $order->get_transaction_id() ) . '</code><br>যে নম্বর থেকে: ' . esc_html( $order->get_meta( '_rtpay_sender' ) ) . '<br>পাঠানোর কথা: ' . wp_kses_post( wc_price( $order->get_meta( '_rtpay_advance' ), $c ) ) . '<br>ডেলিভারির সময় নেবেন: <strong>' . wp_kses_post( wc_price( $order->get_meta( '_rtpay_due' ), $c ) ) . '</strong></p>';
	if ( $order->has_status( 'on-hold' ) ) {
		echo '<p style="color:#b32d2e"><strong>যাচাই বাকি।</strong> অ্যাপ বা SMS-এ TrxID ও টাকা মিললে Status থেকে Processing করুন।</p>';
	}
	echo '</div>';
} );

$rtpay_col = function ( $c ) {
	$o = array();
	foreach ( $c as $k => $v ) {
		$o[ $k ] = $v;
		if ( 'order_status' === $k ) {
			$o['rtpay'] = 'TrxID';
		}
	}
	return $o;
};
$rtpay_cell = function ( $col, $order ) {
	$order = 'rtpay' === $col ? ( $order instanceof WC_Order ? $order : wc_get_order( $order ) ) : null;
	if ( ! rtpay_is( $order ) ) {
		return;
	}
	echo esc_html( rtpay_name( $order ) ) . '<br><code>' . esc_html( $order->get_transaction_id() ) . '</code>';
	if ( $order->has_status( 'on-hold' ) ) {
		echo '<br><strong style="color:#b32d2e">যাচাই বাকি</strong>';
	}
	if ( (float) $order->get_meta( '_rtpay_due' ) > 0 ) {
		echo '<br>বাকি ' . wp_kses_post( wc_price( $order->get_meta( '_rtpay_due' ), array( 'currency' => $order->get_currency() ) ) );
	}
};
add_filter( 'manage_woocommerce_page_wc-orders_columns', $rtpay_col, 21 );
add_action( 'manage_woocommerce_page_wc-orders_custom_column', $rtpay_cell, 10, 2 );
add_filter( 'manage_edit-shop_order_columns', $rtpay_col, 21 );
add_action( 'manage_shop_order_posts_custom_column', $rtpay_cell, 10, 2 );

add_action( 'wp_footer', function () {
	if ( ! is_checkout() ) {
		return;
	}
	?>
<style>.rtpay-one{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;justify-content:space-between;margin:0 0 8px}.rtpay-one label{flex:1 1 190px;margin:0}.rtpay-list{margin:10px 0 14px}.rtpay-one small{display:block;padding-left:28px}</style>
<script>document.addEventListener('click',function(e){var b=e.target.closest('[data-rtpay]');if(!b||!navigator.clipboard)return;navigator.clipboard.writeText(b.dataset.rtpay).then(function(){b.textContent='কপি হয়েছে';setTimeout(function(){b.textContent='কপি'},1500)}).catch(function(){})})</script>
	<?php
} );
