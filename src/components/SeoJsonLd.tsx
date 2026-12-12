/**
 * 结构化数据（JSON-LD）
 *
 * 服务端渲染，供搜索引擎识别书籍与公告。
 * 只放公开信息，不含用户数据。
 */
export function BookJsonLd({
  title,
  author,
  chapterCount,
  url
}: {
  title: string;
  author: string;
  chapterCount: number;
  url: string;
}) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: title,
    author: { '@type': 'Person', name: author },
    numberOfPages: chapterCount,
    inLanguage: 'zh-CN',
    url,
    isAccessibleForFree: true
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

export function ArticleJsonLd({
  title,
  body,
  url,
  publishedAt
}: {
  title: string;
  body: string;
  url: string;
  publishedAt: string | null;
}) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    articleBody: body.slice(0, 500),
    url,
    datePublished: publishedAt,
    inLanguage: 'zh-CN'
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
