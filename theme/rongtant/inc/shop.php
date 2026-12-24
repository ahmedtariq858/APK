<?php
defined( 'ABSPATH' ) || exit;

remove_action( 'woocommerce_before_main_content', 'woocommerce_output_content_wrapper', 10 );
remove_action( 'woocommerce_after_main_content', 'woocommerce_output_content_wrapper_end', 10 );
remove_action( 'woocommerce_sidebar', 'woocommerce_get_sidebar', 10 );
add_action( 'woocommerce_before_main_content', function () {
	echo '<main id="main" class="main in">';
}, 10 );
add_action( 'woocommerce_after_main_content', function () {
	echo '</main>';
}, 10 );

/** ক্যাটাগরি বাটন। */
function rt_cats() {
	$terms = get_terms( array( 'taxonomy' => 'product_cat', 'hide_empty' => true, 'parent' => 0, 'exclude' => array( (int) get_option( 'default_product_cat' ) ) ) );
	if ( is_wp_error( $terms ) || ! $terms ) {
		return;
	}
	$now = is_product_category() ? get_queried_object_id() : 0;
	echo '<nav class="cats" aria-label="ক্যাটাগরি"><a href="' . esc_url( wc_get_page_permalink( 'shop' ) ) . '"' . ( is_shop() && ! is_search() ? ' aria-current="page"' : '' ) . '>সব</a>';
	foreach ( $terms as $t ) {
		echo '<a href="' . esc_url( get_term_link( $t ) ) . '"' . ( $now === $t->term_id ? ' aria-current="page"' : '' ) . '>' . esc_html( $t->name ) . '</a>';
	}
	echo '</nav>';
}
add_action( 'woocommerce_before_shop_loop', 'rt_cats', 5 );
add_filter( 'loop_shop_columns', function () {
	return 4;
} );
add_filter( 'loop_shop_per_page', function () {
	return 16;
} );
add_filter( 'woocommerce_output_related_products_args', function ( $a ) {
	return array_merge( $a, array( 'posts_per_page' => 4, 'columns' => 4 ) );
} );

/** তালিকার বাটন পণ্যের পাতায় নেয়, যাতে সাইজ আর বিবরণ দেখে অর্ডার করা যায়। */
add_filter( 'woocommerce_loop_add_to_cart_link', function ( $html, $product ) {
	$ok = $product->is_in_stock();
	return '<a class="button' . ( $ok ? '' : ' disabled' ) . '" href="' . esc_url( $product->get_permalink() ) . '" aria-label="' . esc_attr( $product->get_name() . ( $ok ? ' অর্ডার করুন' : ' স্টক শেষ' ) ) . '">' . ( $ok ? 'অর্ডার করুন' : 'স্টক শেষ' ) . '</a>';
}, 20, 2 );

/** কত শতাংশ ছাড়। */
add_filter( 'woocommerce_sale_flash', function ( $html, $post, $product ) {
	$best = 0;
	$ids  = $product->is_type( 'variable' ) ? $product->get_visible_children() : array( $product->get_id() );
	foreach ( $ids as $id ) {
		$p = wc_get_product( $id );
		if ( $p && (float) $p->get_regular_price() > 0 && '' !== $p->get_sale_price() && $p->is_on_sale() ) {
			$best = max( $best, round( 100 - 100 * (float) $p->get_sale_price() / (float) $p->get_regular_price() ) );
		}
	}
	return '<span class="onsale">' . esc_html( $best > 0 ? rt_digits( $best ) . '% ছাড়' : 'ছাড়' ) . '</span>';
}, 10, 3 );

/** "এখনই অর্ডার করুন": ব্যাগে রেখে সোজা চেকআউটে। */
add_action( 'woocommerce_after_add_to_cart_button', function () {
	global $product;
	// সাধারণ পণ্যে add-to-cart আসে বাটনের মান হয়ে, তাই আলাদা করে পাঠাতে হয়।
	if ( $product->is_type( 'simple' ) ) {
		echo '<input type="hidden" name="add-to-cart" value="' . esc_attr( $product->get_id() ) . '">';
	}
	if ( $product->is_type( array( 'simple', 'variable' ) ) ) {
		echo '<button type="submit" name="rt_buy" value="1" class="single_add_to_cart_button button rt-buy">এখনই অর্ডার করুন</button>';
	}
} );
add_filter( 'woocommerce_add_to_cart_redirect', function ( $url ) {
	return empty( $_REQUEST['rt_buy'] ) ? $url : wc_get_checkout_url(); // phpcs:ignore WordPress.Security.NonceVerification
} );
add_filter( 'wc_add_to_cart_message_html', function ( $m ) {
	return empty( $_REQUEST['rt_buy'] ) ? $m : ''; // phpcs:ignore WordPress.Security.NonceVerification
} );
add_action( 'woocommerce_single_product_summary', function () {
	global $product;
	$u = rt_whatsapp( $product->get_name() . ' সম্পর্কে জানতে চাই: ' . $product->get_permalink() );
	if ( $u ) {
		echo '<p><a target="_blank" rel="noopener" href="' . esc_url( $u ) . '">WhatsApp-এ জিজ্ঞেস করুন</a></p>';
	}
}, 35 );

/** হেডারের ব্যাগ। */
function rt_bag() {
	$n = WC()->cart ? WC()->cart->get_cart_contents_count() : 0;
	return '<a class="btn sun bag" href="' . esc_url( wc_get_cart_url() ) . '">ব্যাগ <b>' . esc_html( rt_digits( $n ) ) . '</b></a>';
}
add_filter( 'woocommerce_add_to_cart_fragments', function ( $f ) {
	$f['a.bag'] = rt_bag();
	return $f;
} );
