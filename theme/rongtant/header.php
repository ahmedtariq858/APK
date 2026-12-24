<?php defined( 'ABSPATH' ) || exit; ?>
<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width,initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<a class="skip screen-reader-text" href="#main">মূল অংশে যান</a>
<?php if ( rt( 'note' ) ) : ?><div class="note"><?php echo esc_html( rt( 'note' ) ); ?></div><?php endif; ?>
<header class="top"><div class="in">
<?php
if ( has_custom_logo() ) {
	the_custom_logo();
} else {
	echo '<a class="logo" href="' . esc_url( home_url( '/' ) ) . '">' . esc_html( get_bloginfo( 'name' ) ) . '</a>';
}
rt_menu();
if ( rt_woo() ) :
	?>
<form class="find" role="search" action="<?php echo esc_url( home_url( '/' ) ); ?>"><label class="screen-reader-text" for="rt-q">পণ্য খুঁজুন</label><input id="rt-q" type="search" name="s" placeholder="পণ্য খুঁজুন" value="<?php echo esc_attr( get_search_query( false ) ); ?>"><input type="hidden" name="post_type" value="product"><button>খুঁজুন</button></form>
	<?php
	echo rt_bag(); // phpcs:ignore WordPress.Security.EscapeOutput
endif;
?>
</div></header>
