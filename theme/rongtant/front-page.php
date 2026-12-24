<?php
defined( 'ABSPATH' ) || exit;
get_header();
$shop = rt_woo() ? wc_get_page_permalink( 'shop' ) : home_url( '/' );
$img  = rt( 'image' );
?>
<div class="hero"><div class="in"><div><h1><?php echo preg_replace( '/[^\s-]+-[^\s-]+/u', '<span class="nb">$0</span>', esc_html( rt( 'title' ) ) ); // phpcs:ignore WordPress.Security.EscapeOutput ?></h1><p><?php echo esc_html( rt( 'text' ) ); ?></p><a class="btn sun" href="<?php echo esc_url( $shop ); ?>"><?php echo esc_html( rt( 'button' ) ); ?></a></div>
<img src="<?php echo esc_url( $img ? $img : get_template_directory_uri() . '/assets/rail.svg' ); ?>" alt="" width="720" height="440" fetchpriority="high"></div></div>
<div class="facts"><div class="in"><?php foreach ( array( 'fact1', 'fact2', 'fact3' ) as $f ) { echo '<span>' . esc_html( rt( $f ) ) . '</span>'; } ?></div></div>
<main id="main" class="main in">
<?php if ( rt_woo() ) : ?>
<div class="head"><h2>নতুন কালেকশন</h2><a class="btn" href="<?php echo esc_url( $shop ); ?>">সব পণ্য দেখুন</a></div>
	<?php
	rt_cats();
	echo do_shortcode( '[products limit="8" columns="4" orderby="date" order="DESC" visibility="visible"]' );
endif;
if ( 'page' === get_option( 'show_on_front' ) ) {
	while ( have_posts() ) {
		the_post();
		the_content();
	}
}
?>
</main>
<?php
get_footer();
