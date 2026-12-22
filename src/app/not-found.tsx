import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main-content" className="mx-auto max-w-[1040px] px-4 py-20 sm:px-8">
      <h1 className="display text-5xl sm:text-6xl">ไม่พบหน้านี้</h1>
      <p className="mb-8 mt-4 max-w-[50ch]">
        ลิงก์อาจพิมพ์ผิด หรือข้อสอบชุดนี้ถูกลบไปแล้ว
      </p>
      <Button asChild>
        <Link href="/">ดูข้อสอบทั้งหมด</Link>
      </Button>
    </main>
  );
}
