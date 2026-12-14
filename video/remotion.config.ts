import { Config } from "@remotion/cli/config";

// Footage, stills and data.json come straight from the capture script's output.
Config.setPublicDir("capture/out");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setCodec("h264");
Config.setCrf(16);
Config.setConcurrency(4);
