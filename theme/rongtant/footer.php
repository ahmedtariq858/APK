<?php defined( 'ABSPATH' ) || exit; ?>
<footer class="foot"><div class="in">
<div><h3><?php bloginfo( 'name' ); ?></h3><p><?php echo nl2br( esc_html( rt( 'about' ) ? rt( 'about' ) : get_bloginfo( 'description' ) ) ); ?></p></div>
<div><h3>ডেলিভারি</h3><p><?php echo esc_html( rt( 'fact2' ) ); ?><br><?php echo esc_html( rt( 'fact3' ) ); ?></p></div>
<div><h3>যোগাযোগ</h3>
<?php if ( rt_whatsapp() ) : ?><p><a href="<?php echo esc_url( rt_whatsapp() ); ?>" target="_blank" rel="noopener">WhatsApp: <?php echo esc_html( rt( 'whatsapp' ) ); ?></a></p><?php endif; ?>
<?php
if ( has_nav_menu( 'foot' ) ) {
	wp_nav_menu( array( 'theme_location' => 'foot', 'container' => false, 'menu_class' => 'menu', 'depth' => 1 ) );
} elseif ( get_privacy_policy_url() ) {
	the_privacy_policy_link( '<p>', '</p>' );
}
?>
</div></div></footer>
<?php wp_footer(); ?>
</body></html>
