export default function robots() {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://tashkentgrillhouse.example"
  ).replace(/\/$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/menu", "/product/"],
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/cart",
          "/checkout",
          "/payment/",
          "/orders",
          "/profile",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
