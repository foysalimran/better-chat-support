/**
 * Centralized field help / tooltip content.
 *
 * Restored from the original Codestar `title_help` definitions across the admin
 * Views (General.php, Advance.php, Shortcode.php) so every field shows the same
 * descriptive help text
 * buttons) it had in the legacy framework.
 *
 * Keyed by the field's storage key (the same id used in the PHP Views and as
 * the g()/set() key on each page). Look up with getHelp(key).
 *
 *   shape: { help: string }
 */
const FIELD_HELP = {
  "chat_layout": {
    "help": "Choose how your Messenger chat appears."
  },
  "opt-fbid": {
    "help": "Add your profile or page ID to receive messages."
  },
  "show_current_time": {
    "help": "Enable to display the current time before the agent’s message."
  },
  "agent-message": {
    "help": "Add a custom message to display inside the agent’s message box."
  },
  "select-timezone": {
    "help": "Select your local timezone. Availability schedules will be applied based on this timezone."
  },
  "opt-availablity": {
    "help": "Set your daily availability using 24-hour format (e.g., 09:00 to 18:00). To mark a full day as offline, set both From and To values to 00:00."
  },
  "bubble-search": {
    "help": "Show or hide the search box. This helps visitors quickly find an agent when you have many agents."
  },
  "opt-chat-agents": {
    "help": "Add and manage your chat agents. Each agent can have a name, photo, Facebook ID, pre-filled message, timezone, availability, designation, and custom online/offline text. You can add as many agents as you need."
  },
  "agent-fbid": {
    "help": "Add the Facebook ID (profile or page) for this agent to receive messages."
  },
  "agent-online-text": {
    "help": "Set the text that will be shown when the agent is available/online (e.g., “I am Online”)."
  },
  "agent-offline-text": {
    "help": "Set the text that will be shown when the agent is unavailable/offline (e.g., “I am Offline”)."
  },
  "header_close_icon": {
    "help": "Show a small close (\u00d7) button in the top-right corner of the header so visitors can close the chat box without clicking the floating bubble again."
  },
  "agent_photo_type": {
    "help": "Choose how the agent photo is displayed:"
  },
  "agent-photo": {
    "help": "Upload an agent photo to display inside the chat bubble."
  },
  "agent-name": {
    "help": "Enter the agent’s name to display inside the chat bubble."
  },
  "agent-subtitle": {
    "help": "Enter a subtitle to display below the agent’s name in the chat bubble."
  },
  "offline_agent_subtitle": {
    "help": "Enter a subtitle to display when the agent is offline in the chat bubble."
  },
  "bubble-title": {
    "help": "Enter the main title text to display at the top of the chat bubble."
  },
  "bubble-subtitle": {
    "help": "Enter a subtitle to display below the main title inside the chat bubble."
  },
  "header-content-position": {
    "help": "Choose the alignment for the header content."
  },
  "before-chat-icon": {
    "help": "Select an icon to display before the send message button text."
  },
  "before-chat-icon-native": {
    "help": "Choose a native icon from the built-in library of 2000+ icons to display before the send message button text."
  },
  "before-chat-icon-custom": {
    "help": "Upload or select a custom icon from your media library to display before the send message button text."
  },
  "chat-button-text": {
    "help": "Enter the text to display on the send message button."
  },
  "footer_content": {
    "help": "Enable or disable the footer text below the chat box. You can also replace the default text with your own custom message."
  },
  "footer_content_text": {
    "help": "Enter the text or HTML you’d like to show in the footer when the footer content option is enabled."
  },
  "opt-button-style": {
    "help": "Choose a style for the floating chat button from the available design options."
  },
  "agent_avatar_type": {
    "help": "Choose how the agent photo is displayed:"
  },
  "agent_avatar": {
    "help": "Upload an agent photo to display inside the chat bubble."
  },
  "chat_button_image_type": {
    "help": "Choose how the button image is displayed:"
  },
  "chat_button_image": {
    "help": "Upload an agent photo to display inside the chat bubble."
  },
  "button_top_label": {
    "help": "Enter the text to display inside the floating chat button top label."
  },
  "bubble-text": {
    "help": "Enter the text to display inside the floating chat button main label."
  },
  "chat_button_top_label": {
    "help": "Enter the text to display inside the floating chat button top label."
  },
  "chat_button_text": {
    "help": "Enter the text to display inside the floating chat button main label."
  },
  "online_text": {
    "help": "Set the text to display when the agent is online and available for chat."
  },
  "offline_text": {
    "help": "Set the text to display when the agent is offline or unavailable for chat."
  },
  "circle-button-icon-1": {
    "help": "Select an icon to display inside the circular chat button."
  },
  "circle-button-icon-native": {
    "help": "Choose a native icon from the built-in library of 2000+ icons to display inside the circular chat button."
  },
  "circle-button-icon-custom": {
    "help": "Upload or select a custom icon from your media library to display inside the circular chat button."
  },
  "circle-button-close-1": {
    "help": "Select the icon to display when the circular chat button is in the close state."
  },
  "circle-button-close-native": {
    "help": "Choose a native icon from the built-in library to display when the circular chat button is in the close state."
  },
  "circle-button-close-custom": {
    "help": "Upload or select a custom icon from your media library to display when the circular chat button is in the close state."
  },
  "circle-button-icon": {
    "help": "Select an icon to display inside the floating chat button."
  },
  "button-icon-native": {
    "help": "Choose a native icon from the built-in library of 2000+ icons to display inside the floating chat button."
  },
  "button-icon-custom": {
    "help": "Upload or select a custom icon from your media library to display inside the floating chat button."
  },
  "circle-button-close": {
    "help": "Select the icon to display when the floating chat button is in the close state."
  },
  "button-close-native": {
    "help": "Choose a native icon from the built-in library to display when the floating chat button is in the close state."
  },
  "button-close-custom": {
    "help": "Upload or select a custom icon from your media library to display when the floating chat button is in the close state."
  },
  "circle-animation": {
    "help": "Select the animation effect used when toggling the circular chat button between open and close states."
  },
  "button_size": {
    "help": "Select the size of the button."
  },
  "button_size_custom": {
    "help": "Scale in percentage relative to normal size."
  },
  "bubble_icon_color": {
    "help": "You can define normal and hover colors for the button icon."
  },
  "bubble_icon_bg": {
    "help": "Enable/Disable Button Inner Icon Background"
  },
  "bubble_icon_bg_color": {
    "help": "You can define normal and hover background colors for the button icon."
  },
  "bubble_button_bg": {
    "help": "Set your button background color."
  },
  "bubble_button_text": {
    "help": "Set your button label color."
  },
  "bubble_button_border": {
    "help": "Set border for the floating chat button."
  },
  "notification_icon": {
    "help": "Toggle to show or hide the notification icon in the interface."
  },
  "notification_number": {
    "help": "Select a number to display as a notification badge on the icon. Choose \"None\" to hide the number."
  },
  "bubble_icon_border": {
    "help": "Set border for the floating chat button."
  },
  "bubble-button-padding": {
    "help": "Adjust the inner spacing (padding) of the floating chat button."
  },
  "bubble_button_tooltip": {
    "help": "Enable and customize the tooltip text that appears when hovering over the floating chat button."
  },
  "bubble_button_tooltip_text": {
    "help": "Enter the text that will appear inside the tooltip when hovering over the floating chat button."
  },
  "bubble_button_tooltip_background": {
    "help": "Choose the background color for the tooltip that appears when hovering over the floating chat button."
  },
  "bubble_button_tooltip_width": {
    "help": "Set the maximum width of the tooltip that appears when hovering over the floating chat button."
  },
  "bubble-position": {
    "help": "Select the screen position where the floating chat button will appear."
  },
  "right_bottom": {
    "help": "Set the margin (spacing) of the floating chat button from the bottom and right edges of the screen. Adjust to reposition the button as needed."
  },
  "left_bottom": {
    "help": "Set the margin (spacing) of the floating chat button from the bottom and left edges of the screen. Adjust to reposition the button as needed."
  },
  "right_middle": {
    "help": "Set the margin (spacing) of the floating chat button from the right edge of the screen when positioned in the middle. Adjust to fine-tune its placement."
  },
  "left_middle": {
    "help": "Set the margin (spacing) of the floating chat button from the left edge of the screen when positioned in the middle. Adjust to fine-tune its placement."
  },
  "enable-positioning-tablet": {
    "help": "Enable this option to set a custom bubble position specifically for tablet devices. Useful for optimizing layout and user experience on medium screens."
  },
  "bubble-position-tablet": {
    "help": "Select the screen position where the chat bubble will appear."
  },
  "right_bottom_tablet": {
    "help": "Set the margin (spacing) of the chat bubble from the bottom and right edges of the screen. Adjust to fine-tune its placement."
  },
  "left_bottom_tablet": {
    "help": "Set the margin (spacing) of the chat bubble from the bottom and left edges of the screen. Adjust to fine-tune its placement."
  },
  "right_middle_tablet": {
    "help": "Set the margin (spacing) of the chat bubble from the right edge of the screen when positioned in the middle. Adjust to fine-tune its placement."
  },
  "left_middle_tablet": {
    "help": "Set the margin (spacing) of the chat bubble from the left edge of the screen when positioned in the middle. Adjust to fine-tune its placement."
  },
  "enable-positioning-mobile": {
    "help": "Enable this option to set a custom chat bubble position specifically for mobile devices. Useful for optimizing layout and usability on smaller screens."
  },
  "bubble-position-mobile": {
    "help": "Select the screen position where the chat bubble will appear."
  },
  "right_bottom_mobile": {
    "help": "Set the margin (spacing) of the chat bubble from the bottom and right edges of the screen. Adjust to reposition the bubble as needed."
  },
  "left_bottom_mobile": {
    "help": "Set the margin (spacing) of the chat bubble from the bottom and left edges of the screen. Adjust to reposition the bubble as needed."
  },
  "right_middle_mobile": {
    "help": "Set the margin (spacing) of the chat bubble from the right edge of the screen when positioned in the middle. Adjust to fine-tune its placement."
  },
  "left_middle_mobile": {
    "help": "Set the margin (spacing) of the chat bubble from the left edge of the screen when positioned in the middle. Adjust to fine-tune its placement."
  },
  "autoshow-popup": {
    "help": "Enable this option to automatically open the chat popup when the page loads. Useful for drawing visitor attention without requiring a click."
  },
  "auto_open_popup_timeout": {
    "help": "Set the delay (in seconds) before the chat popup automatically opens after the page loads."
  },
  "select-animation": {
    "help": "Choose an animation style for how the chat bubble appears on the screen. You can pick a specific effect or select \"Random\" to apply a different animation each time."
  },
  "theme_style": {
    "help": "Select the visual style for your chat bubble. This setting changes the overall look and feel of the chat interface."
  },
  "bubble-style": {
    "help": "Choose a color mode for the chat bubble. This controls the overall appearance and theme style of the bubble."
  },
  "alternative_mSupportBubble": {
    "help": "Add custom CSS selectors (e.g., .classname, #idname) that can also act as triggers to open the chat bubble. Useful when you want other elements on your site to open the chat besides the default button."
  },
  "color_settings": {
    "help": "Set your brand colors for the chat bubble. Adjust the Primary and Secondary colors to match your site style."
  },
  "send_button_color": {
    "help": "Choose the colors for the send button."
  },
  "bubble-visibility": {
    "help": "Everywhere:"
  },
  "visibility": {
    "help": "Select where the chat bubble should be visible. You can enable it by specific content types such as pages, posts, products, categories, or tags."
  },
  "better_chat_support_typography_family": {
    "help": "Select the font family and weight for your chat bubble text. Adjust these options to keep the widget consistent with your site’s typography."
  },
  "cleanup_data_deletion": {
    "help": "Enable this option to completely remove all Better Chat Support plugin data when the plugin is deleted from your site."
  },
  "open_in_new_tab": {
    "help": "Enable this option to open the Messenger chat link in a new browser tab when clicked."
  },
  "analytics_retention_days": {
    "help": "Individual analytics events older than this are deleted in small batches in the background. Daily totals are kept, so reports for older dates keep working."
  },
  "analytics_track_editors": {
    "help": "When off, logged-in users who can edit posts (admins, editors, authors) are not counted, and the tracking script is not loaded for them."
  },
  "mcs_custom_css": {
    "help": "Add your own custom CSS to override or extend the default styling of the chat box."
  },
  "mcs_custom_js": {
    "help": "Add your own custom JavaScript to extend or customize chat box behavior."
  },
  "opt-shortcode-select": {
    "help": "Choose between Simple or Advanced button styles for the shortcode. The Advanced style supports agent details (photo, name, designation), while the Simple style is a basic Messenger button."
  }
}

/**
 * Resolve a field's help into <FormField> props:
 *   { help }
 * Returns null when the field has no help entry.
 */
export function getHelp(key) {
  const e = FIELD_HELP[key];
  if (!e) return null;
  return {
    help:      e.help || "",
  };
}
