import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // snowflake-sdk は Node.js 専用の CJS パッケージのため、バンドルせず実行時に require する
  serverExternalPackages: ["snowflake-sdk"],
};

export default nextConfig;
