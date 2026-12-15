export default function Template({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // template.tsx remounts on every navigation, so this gives each page a
  // short fade/slide-in while Header/Footer (in layout) stay put and the
  // nav pill can slide between tabs.
  return <div className="flex flex-1 animate-page-in flex-col">{children}</div>;
}
