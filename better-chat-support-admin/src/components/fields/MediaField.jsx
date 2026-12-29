import { Button } from "@/components/ui/button";
import { __ } from "../../utils/i18n";

/**
 * WordPress media library uploader.
 * value: { url: "...", id: "..." } or just a URL string.
 * Requires wp.media to be enqueued (wp_enqueue_media).
 */
export default function MediaField({ value = {}, onChange, placeholder = "Upload or select an image", preview = true }) {
  const url = typeof value === "string" ? value : (value?.url ?? "");
  const tPlaceholder = __(placeholder);

  const openMediaLibrary = () => {
    if (!window.wp?.media) {
      alert(__("WordPress media library is not available."));
      return;
    }
    const frame = window.wp.media({
      title: __("Select Image"),
      button: { text: __("Use this image") },
      multiple: false,
      library: { type: "image" },
    });
    frame.on("select", () => {
      const attachment = frame.state().get("selection").first().toJSON();
      onChange({ url: attachment.url, id: attachment.id });
    });
    frame.open();
  };

  return (
    <div className="flex flex-col gap-3 max-w-sm">
      {preview && url && (
        <div className="relative group w-32 h-32 rounded-lg overflow-hidden border border-border bg-muted/40">
          <img src={url} alt={__("Preview")} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => onChange({ url: "", id: "" })}
            className="absolute inset-0 bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          >
            {__("Remove")}
          </button>
        </div>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={openMediaLibrary}>
          {url ? __("Change Image") : __("Select Image")}
        </Button>
        {url && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onChange({ url: "", id: "" })}
            className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
          >
            {__("Remove")}
          </Button>
        )}
      </div>
      {!url && (
        <p className="text-xs text-muted-foreground">{tPlaceholder}</p>
      )}
    </div>
  );
}
