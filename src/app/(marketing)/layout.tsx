import Navbar from '@/components/navbar/Navbar';
import Footer from '@/components/footer/Footer';

/**
 * Marketing layout — wraps homepage, login, pricing, contact-us.
 * Injects the public-facing Navbar and Footer around page content.
 */
export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main>{children}</main>
      <Footer />
    </>
  );
}
