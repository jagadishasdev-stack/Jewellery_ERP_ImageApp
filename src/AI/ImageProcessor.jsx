import axios from "axios";

const API_BASE = process.env.REACT_APP_IMAGE_TO_AI_IMAGE;

export async function processImage({ prompt, imageFile }) {
  try {
    let response;

    // CASE 1: prompt only → text-to-image API
    if (!imageFile) {
      response = await axios.post(`https://${process.env.REACT_APP_IMAGE_TO_AI_IMAGE}/api/auth/generate-image`, {
        prompt,
        imageSize: "512x512",
      });
      const base64Data = response.data?.data?.image?.data;
      if (!base64Data) throw new Error("No image data received");
      const blob = await (await fetch(`data:image/png;base64,${base64Data}`)).blob();
      return URL.createObjectURL(blob);
    }

    // CASE 2: prompt + image → edit-image API
    const formData = new FormData();
    formData.append("prompt", prompt);
    formData.append("image", imageFile);

    response = await axios.post(`https://${process.env.REACT_APP_IMAGE_TO_AI_IMAGE}/api/auth/edit-image`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    const base64Data = response.data?.editedImage;
    if (!base64Data) throw new Error("No edited image data received");
    const blob = await (await fetch(`data:image/png;base64,${base64Data}`)).blob();
    return URL.createObjectURL(blob);
  } catch (err) {
    console.error("❌ Image processing failed:", err);
    throw err;
  }
}
