import { createRoot } from "react-dom/client";
import { VideoDialog } from "@/components/ui/video-dialog";

createRoot(document.getElementById("root")!).render(
  <>
    {["https://player.example.org", location.origin].map(origin => (
      <VideoDialog
        key={origin}
        label="영상"
        trigger={<button>{origin}</button>}
        embedOrigin={origin}
        src={origin + "/embed/1"}
      />
    ))}
  </>,
);
