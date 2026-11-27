export type GitHubRepo = { full_name:string; html_url:string; description:string|null; stargazers_count:number; forks_count:number; open_issues_count:number; default_branch:string; language:string|null; pushed_at:string };
const cache = new Map<string,{ until:number; value:unknown }>();
async function github<T>(path:string):Promise<T|null> {
 const existing=cache.get(path); if(existing && existing.until>Date.now()) return existing.value as T;
 try { const response=await fetch(`https://api.github.com${path}`,{headers:{Accept:'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28',...(process.env.GITHUB_TOKEN?{Authorization:`Bearer ${process.env.GITHUB_TOKEN}`}:{})},next:{revalidate:900}}); if(!response.ok) throw new Error(`GitHub API returned ${response.status}`); const value=await response.json() as T; cache.set(path,{until:Date.now()+900_000,value}); return value; } catch { return existing?.value as T ?? null; }
}
export const getRepo=(repo:string)=>github<GitHubRepo>(`/repos/r4351546-source/${repo}`);
export const getActivity=async(repo:string)=>Promise.all([github<Array<{sha:string;html_url:string;commit:{message:string;author:{date:string}|null};author:{login:string}|null}>>(`/repos/r4351546-source/${repo}/commits?per_page=5`),github<Array<{name:string;tag_name:string;html_url:string;published_at:string|null}>>(`/repos/r4351546-source/${repo}/releases?per_page=5`),github<Array<{login:string;contributions:number;html_url:string}>>(`/repos/r4351546-source/${repo}/contributors?per_page=10`)]);
