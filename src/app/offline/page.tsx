import Link from 'next/link';

export const metadata = { title: '离线' };

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <div className="text-4xl" aria-hidden>
        📴
      </div>
      <h1 className="mt-3 text-xl font-bold">当前没有网络</h1>
      <p className="mt-2 text-sm text-[rgb(var(--muted))]">
        已加载的章节仍可阅读，其它内容需要联网。
      </p>
      <Link
        href="/"
        className="mt-4 inline-block rounded-full bg-[rgb(var(--brand))] px-5 py-2 text-sm font-semibold text-white"
      >
        回到首页
      </Link>
    </div>
  );
}
