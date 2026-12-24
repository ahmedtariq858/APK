<?php
defined( 'ABSPATH' ) || exit;
if ( post_password_required() ) {
	return;
}
echo '<section id="comments">';
if ( have_comments() ) {
	echo '<h2>মন্তব্য</h2><ol class="commentlist">';
	wp_list_comments();
	echo '</ol>';
	the_comments_pagination();
}
comment_form();
echo '</section>';
