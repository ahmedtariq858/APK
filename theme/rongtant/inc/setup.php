<?php
defined( 'ABSPATH' ) || exit;

add_action( 'admin_menu', function () {
	add_theme_page( 'দোকান সেটআপ', 'দোকান সেটআপ', 'manage_woocommerce', 'rt-setup', 'rt_setup_page' );
} );
add_action( 'admin_notices', function () {
	if ( ! get_option( 'rt_setup_done' ) && current_user_can( 'manage_woocommerce' ) && 'appearance_page_rt-setup' !== get_current_screen()->id ) {
		echo '<div class="notice notice-info"><p>Rongtant থিম চালু হয়েছে। <a href="' . esc_url( admin_url( 'themes.php?page=rt-setup' ) ) . '">দোকান সেটআপ করুন</a></p></div>';
	}
} );

function rt_demo_ids() {
	return get_posts( array( 'post_type' => array( 'product', 'attachment' ), 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => '_rt_demo', 'meta_value' => '1' ) ); // phpcs:ignore WordPress.DB.SlowDBQuery
}

function rt_setup_page() {
	$msg = get_transient( 'rt_setup_msg' );
	delete_transient( 'rt_setup_msg' );
	echo '<div class="wrap"><h1>দোকান সেটআপ</h1>';
	if ( $msg ) {
		echo '<div class="notice notice-success"><p>' . implode( '<br>', array_map( 'esc_html', (array) $msg ) ) . '</p></div>'; // phpcs:ignore WordPress.Security.EscapeOutput
	}
	echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="rt_setup">';
	wp_nonce_field( 'rt_setup' );
	?>
	<p>নতুন সাইটে একবার চালান। চালু দোকানে চালালে নিচের সেটিংগুলো বদলে যাবে।</p>
	<p><label><input type="checkbox" name="base" value="1" checked> মুদ্রা টাকা, বিক্রি শুধু বাংলাদেশে, ক্যাশ অন ডেলিভারি চালু, অ্যাকাউন্ট ছাড়া অর্ডার</label></p>
	<p><label><input type="checkbox" name="pages" value="1" checked> ব্যাগ ও চেকআউট পাতা এই থিমের ছোট ফর্মে বদলান (এই দুই পাতার এখনকার লেখা মুছে যাবে)</label></p>
	<p><label><input type="checkbox" name="ship" value="1" checked> ডেলিভারি চার্জ বসান</label>
		ঢাকা জেলা <input type="number" name="in" value="70" min="0" style="width:80px"> টাকা, বাকি দেশ <input type="number" name="out" value="130" min="0" style="width:80px"> টাকা
		<br><span class="description">আগে থেকে কোনো শিপিং জোন থাকলে এটি বাদ যাবে।</span></p>
	<p><label><input type="checkbox" name="demo" value="1"> ১২টি নমুনা পণ্য যোগ করুন (ক্লায়েন্টকে দেখানোর জন্য)</label></p>
	<?php submit_button( 'সেটআপ চালান' ); ?>
	</form>
	<?php if ( rt_demo_ids() ) : ?>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>"><input type="hidden" name="action" value="rt_undemo"><?php wp_nonce_field( 'rt_undemo' ); ?>
	<p>আসল দোকান চালুর আগে নমুনা পণ্য ও ছবি মুছে নিন।</p><button class="button button-link-delete">নমুনা পণ্য মুছুন</button></form>
	<?php endif; ?>
	</div>
	<?php
}

function rt_done( $msg ) {
	set_transient( 'rt_setup_msg', $msg, 60 );
	wp_safe_redirect( admin_url( 'themes.php?page=rt-setup' ) );
	exit;
}

add_action( 'admin_post_rt_setup', function () {
	check_admin_referer( 'rt_setup' );
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		wp_die( 'অনুমতি নেই।' );
	}
	rt_done( rt_setup_run( wp_unslash( $_POST ) ) );
} );
add_action( 'admin_post_rt_undemo', function () {
	check_admin_referer( 'rt_undemo' );
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		wp_die( 'অনুমতি নেই।' );
	}
	foreach ( rt_demo_ids() as $id ) {
		$p = 'product' === get_post_type( $id ) ? wc_get_product( $id ) : null;
		if ( $p ) {
			foreach ( $p->get_children() as $child ) {
				wp_delete_post( $child, true );
			}
			$p->delete( true );
		} else {
			wp_delete_attachment( $id, true );
		}
	}
	rt_done( array( 'নমুনা পণ্য ও ছবি মুছে ফেলা হয়েছে।' ) );
} );

function rt_setup_run( $in ) {
	$msg = array();
	if ( ! empty( $in['base'] ) ) {
		foreach ( array(
			'woocommerce_currency'                   => 'BDT',
			'woocommerce_currency_pos'               => 'right_space',
			'woocommerce_price_num_decimals'         => 0,
			'woocommerce_default_country'            => 'BD:BD-13',
			'woocommerce_allowed_countries'          => 'specific',
			'woocommerce_specific_allowed_countries' => array( 'BD' ),
			'woocommerce_ship_to_countries'          => '',
			'woocommerce_default_customer_address'   => '',
			'woocommerce_shipping_cost_requires_address' => 'yes',
			'woocommerce_enable_guest_checkout'      => 'yes',
			'woocommerce_checkout_privacy_policy_text' => 'আপনার তথ্য শুধু অর্ডার পৌঁছানো ও যোগাযোগের কাজে ব্যবহার হবে। [privacy_policy]',
			'woocommerce_thumbnail_cropping'         => 'custom',
			'woocommerce_thumbnail_cropping_custom_width'  => 4,
			'woocommerce_thumbnail_cropping_custom_height' => 5,
		) as $k => $v ) {
			update_option( $k, $v );
		}
		$cod = (array) get_option( 'woocommerce_cod_settings', array() );
		update_option( 'woocommerce_cod_settings', array_merge( $cod, array( 'enabled' => 'yes', 'title' => 'ক্যাশ অন ডেলিভারি', 'description' => 'পণ্য হাতে পেয়ে টাকা দিন।', 'instructions' => 'পণ্য হাতে পেয়ে টাকা দিন।' ) ) );
		$msg[] = 'মুদ্রা, দেশ ও ক্যাশ অন ডেলিভারি ঠিক করা হয়েছে।';
	}
	if ( ! empty( $in['pages'] ) ) {
		foreach ( array( 'cart' => array( 'ব্যাগ', '[woocommerce_cart]' ), 'checkout' => array( 'অর্ডার করুন', '[woocommerce_checkout]' ) ) as $k => $v ) {
			$id   = (int) get_option( "woocommerce_{$k}_page_id" );
			$post = array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => $v[0], 'post_content' => $v[1] );
			if ( $id && get_post( $id ) ) {
				wp_update_post( $post + array( 'ID' => $id ) );
			} else {
				update_option( "woocommerce_{$k}_page_id", wp_insert_post( $post + array( 'post_name' => $k ) ) );
			}
		}
		$msg[] = 'ব্যাগ ও চেকআউট পাতা তৈরি।';
	}
	if ( ! empty( $in['ship'] ) ) {
		if ( WC_Shipping_Zones::get_zones() ) {
			$msg[] = 'আগে থেকেই শিপিং জোন আছে, তাই ডেলিভারি চার্জ বদলানো হয়নি।';
		} else {
			foreach ( array( array( 'ঢাকা জেলা', 'BD:BD-13', 'state', $in['in'] ), array( 'ঢাকার বাইরে', 'BD', 'country', $in['out'] ) ) as $i => $z ) {
				$zone = new WC_Shipping_Zone();
				$zone->set_zone_name( $z[0] );
				$zone->set_zone_order( $i );
				$zone->add_location( $z[1], $z[2] );
				$zone->save();
				$mid = $zone->add_shipping_method( 'flat_rate' );
				update_option( "woocommerce_flat_rate_{$mid}_settings", array( 'title' => 'হোম ডেলিভারি', 'tax_status' => 'none', 'cost' => (string) absint( $z[3] ) ) );
			}
			WC_Cache_Helper::get_transient_version( 'shipping', true );
			set_theme_mod( 'rt_fact2', 'ঢাকায় ডেলিভারি ' . rt_digits( absint( $in['in'] ) ) . ' টাকা' );
			set_theme_mod( 'rt_fact3', 'ঢাকার বাইরে ' . rt_digits( absint( $in['out'] ) ) . ' টাকা' );
			$msg[] = 'ডেলিভারি চার্জ বসানো হয়েছে।';
		}
	}
	if ( ! empty( $in['demo'] ) ) {
		if ( rt_demo_ids() ) {
			$msg[] = 'নমুনা পণ্য আগেই আছে।';
		} else {
			$bad   = rt_demo();
			$msg[] = $bad ? "নমুনা পণ্য যোগ হয়েছে, তবে {$bad}টি ছবি কপি করা যায়নি। uploads ফোল্ডারের অনুমতি দেখুন।" : '১২টি নমুনা পণ্য যোগ হয়েছে।';
		}
	}
	update_option( 'rt_setup_done', 1 );
	return $msg ? $msg : array( 'কিছু বাছাই করা হয়নি।' );
}

function rt_demo() {
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$rows = array(
		array( 'শাড়ি', 'লাল পাড় জামদানি শাড়ি', 3850, 4500, 8, 'হালকা জমিনে লাল পাড়, সঙ্গে ব্লাউজ পিস।' ),
		array( 'পাঞ্জাবি', 'নীল কটন পাঞ্জাবি', 1450, 1750, 15, 'নরম কটন, বুকে হালকা কাজ। সারাদিন পরার মতো আরাম।' ),
		array( 'থ্রি-পিস', 'হলুদ ব্লক প্রিন্ট থ্রি-পিস', 1890, 2200, 12, 'কামিজ, সালোয়ার ও ওড়না। ব্লক প্রিন্টের কাজ।' ),
		array( 'শাল', 'মেরুন নকশি শাল', 1250, 1500, 10, 'শীতের জন্য নরম ও উষ্ণ, দুই মাথায় ঝালর।' ),
		array( 'পাঞ্জাবি', 'সাদা এমব্রয়ডারি পাঞ্জাবি', 1950, 0, 9, 'সোনালি সুতার কাজ করা, উৎসবে পরার জন্য।' ),
		array( 'শাড়ি', 'সবুজ তাঁতের শাড়ি', 1650, 1950, 14, 'হাতে বোনা তাঁতের সুতি শাড়ি, চওড়া পাড়।' ),
		array( 'থ্রি-পিস', 'ফিরোজা কটন থ্রি-পিস', 1650, 0, 11, 'সুতি কাপড়, নিত্যদিনের ব্যবহারের জন্য।' ),
		array( 'শাল', 'নীল চেক শাল', 1100, 0, 6, 'হালকা ওজন, ছেলে মেয়ে সবার জন্য।' ),
		array( 'শাড়ি', 'বেগুনি সিল্ক শাড়ি', 4900, 5600, 4, 'উজ্জ্বল সিল্ক, আঁচলে সোনালি কাজ।' ),
		array( 'পাঞ্জাবি', 'মেরুন সিল্ক পাঞ্জাবি', 2450, 2900, 7, 'বিয়ে ও দাওয়াতের জন্য মানানসই।' ),
		array( 'থ্রি-পিস', 'গোলাপি এমব্রয়ডারি থ্রি-পিস', 2750, 3200, 5, 'গলায় ও নিচের পাড়ে এমব্রয়ডারি।' ),
		array( 'শাল', 'সরিষা রঙের শাল', 1350, 1600, 0, 'মোটা বুনন, বেশি শীতের জন্য।' ),
	);
	$sizes = array( 'পাঞ্জাবি' => array( '৩৮', '৪০', '৪২', '৪৪' ), 'থ্রি-পিস' => array( 'M', 'L', 'XL' ) );
	$bad   = 0;
	foreach ( $rows as $i => $r ) {
		$term = term_exists( $r[0], 'product_cat' );
		$term = $term ? $term : wp_insert_term( $r[0], 'product_cat' );
		$var  = isset( $sizes[ $r[0] ] );
		$p    = $var ? new WC_Product_Variable() : new WC_Product_Simple();
		$p->set_name( $r[1] );
		$p->set_short_description( $r[5] );
		$p->set_date_created( time() - $i * 60 );
		if ( ! is_wp_error( $term ) ) {
			$p->set_category_ids( array( (int) $term['term_id'] ) );
		}
		$p->set_manage_stock( true );
		$p->set_stock_quantity( $r[4] );
		$p->update_meta_data( '_rt_demo', '1' );
		$img = rt_demo_image( $i + 1, $r[1] );
		$img ? $p->set_image_id( $img ) : $bad++;
		if ( $var ) {
			$a = new WC_Product_Attribute();
			$a->set_name( 'সাইজ' );
			$a->set_options( $sizes[ $r[0] ] );
			$a->set_visible( true );
			$a->set_variation( true );
			$p->set_attributes( array( $a ) );
		} else {
			rt_demo_price( $p, $r );
		}
		$id = $p->save();
		if ( $var ) {
			foreach ( $sizes[ $r[0] ] as $s ) {
				$v = new WC_Product_Variation();
				$v->set_parent_id( $id );
				$v->set_attributes( array( sanitize_title( 'সাইজ' ) => $s ) );
				rt_demo_price( $v, $r );
				$v->save();
			}
			WC_Product_Variable::sync( $id );
		}
	}
	return $bad;
}
function rt_demo_price( $p, $r ) {
	$p->set_regular_price( (string) ( $r[3] ? $r[3] : $r[2] ) );
	if ( $r[3] ) {
		$p->set_sale_price( (string) $r[2] );
	}
}
function rt_demo_image( $n, $alt ) {
	$up = wp_upload_bits( "rongtant-demo-{$n}.jpg", null, file_get_contents( get_template_directory() . "/assets/products/p{$n}.jpg" ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	if ( ! empty( $up['error'] ) ) {
		return 0;
	}
	$id = wp_insert_attachment( array( 'post_mime_type' => 'image/jpeg', 'post_title' => $alt, 'post_status' => 'inherit' ), $up['file'] );
	wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $up['file'] ) );
	update_post_meta( $id, '_wp_attachment_image_alt', $alt );
	update_post_meta( $id, '_rt_demo', '1' );
	return $id;
}
