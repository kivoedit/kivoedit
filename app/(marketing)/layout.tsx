import { Footer } from "@/components/marketing/Footer";
import { Nav } from "@/components/marketing/Nav";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative bg-night text-snow">
      <Nav />
      <main className="-mt-[4.5rem]">{children}</main>
      <Footer />
    </div>
  );
}
