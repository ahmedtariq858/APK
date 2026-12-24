<?php
defined( 'ABSPATH' ) || exit;

add_action( 'customize_register', function ( $c ) {
	$d = rt_defaults();
	$c->add_section( 'rt', array( 'title' => 'দোকানের সাজ', 'priority' => 25 ) );
	$fields = array(
		'main'     => array( 'মূল রং', 'color' ),
		'sun'      => array( 'দ্বিতীয় রং', 'color' ),
		'whatsapp' => array( 'WhatsApp নম্বর (01XXXXXXXXX)', 'text' ),
		'note'     => array( 'একদম উপরের ঘোষণা (খালি রাখলে দেখাবে না)', 'text' ),
		'title'    => array( 'হোম পেজের শিরোনাম', 'text' ),
		'text'     => array( 'শিরোনামের নিচের লেখা', 'textarea' ),
		'button'   => array( 'বাটনের লেখা', 'text' ),
		'image'    => array( 'হোম পেজের ছবি', 'image' ),
		'fact1'    => array( 'সুবিধা ১', 'text' ),
		'fact2'    => array( 'সুবিধা ২', 'text' ),
		'fact3'    => array( 'সুবিধা ৩', 'text' ),
		'about'    => array( 'ফুটারে দোকানের পরিচয় ও ঠিকানা', 'textarea' ),
		'digits'   => array( 'দাম বাংলা সংখ্যায় দেখান', 'checkbox' ),
	);
	$clean = array(
		'color'    => 'sanitize_hex_color',
		'image'    => 'esc_url_raw',
		'textarea' => 'sanitize_textarea_field',
		'checkbox' => 'wp_validate_boolean',
		'text'     => 'sanitize_text_field',
	);
	foreach ( $fields as $k => $f ) {
		$c->add_setting( 'rt_' . $k, array( 'default' => $d[ $k ], 'sanitize_callback' => $clean[ $f[1] ] ) );
		$a = array( 'label' => $f[0], 'section' => 'rt', 'settings' => 'rt_' . $k );
		if ( 'color' === $f[1] ) {
			$c->add_control( new WP_Customize_Color_Control( $c, 'rt_' . $k, $a ) );
		} elseif ( 'image' === $f[1] ) {
			$c->add_control( new WP_Customize_Image_Control( $c, 'rt_' . $k, $a ) );
		} else {
			$c->add_control( 'rt_' . $k, $a + array( 'type' => $f[1] ) );
		}
	}
} );
