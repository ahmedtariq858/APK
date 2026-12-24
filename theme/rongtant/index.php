<?php
defined( 'ABSPATH' ) || exit;
get_header();
$wide = rt_woo() && ( is_cart() || is_checkout() || is_account_page() );
?>
<main id="main" class="main in"><div class="<?php echo $wide ? 'wide' : 'text'; ?>">
<?php
if ( is_archive() ) {
	the_archive_title( '<h1>', '</h1>' );
} elseif ( is_search() ) {
	echo '<h1>' . esc_html( get_search_query( false ) ) . '</h1>';
}
if ( ! have_posts() ) {
	echo '<p>এখানে এখনো কিছু নেই।</p>';
}
while ( have_posts() ) :
	the_post();
	?>
<article <?php post_class(); ?>>
	<?php
	if ( is_singular() ) {
		the_title( '<h1>', '</h1>' );
		the_post_thumbnail( 'large' );
		the_content();
		wp_link_pages();
		if ( comments_open() || get_comments_number() ) {
			comments_template();
		}
	} else {
		the_title( '<h2><a href="' . esc_url( get_permalink() ) . '">', '</a></h2>' );
		the_excerpt();
	}
	?>
</article>
	<?php
endwhile;
the_posts_pagination();
?>
</div></main>
<?php
get_footer();
