/** The few words `llms.txt` writes itself, in the locale's language. */
export function createLlmsLabels(lang: string) {
  const chinese = /^zh(?:-|$)/i.test(lang)
  return chinese
    ? {
        other: '其他',
        fullText: '全文',
        everyPage: '全部文档',
        pageCount: (count: number) => `${count} 页`,
      }
    : {
        other: 'Other',
        fullText: 'Full text',
        everyPage: 'All documentation',
        pageCount: (count: number) => `${count} ${count === 1 ? 'page' : 'pages'}`,
      }
}
