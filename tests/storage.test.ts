import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({habitList:vi.fn(),dayList:vi.fn(),get:vi.fn(),create:vi.fn(),update:vi.fn()}));
vi.mock('aws-amplify/data',()=>({generateClient:()=>({models:{Habit:{list:mocks.habitList},Day:{list:mocks.dayList,get:mocks.get,create:mocks.create,update:mocks.update}}})}));
import { loadJournal, saveDay } from '../src/storage';
import type { Journal } from '../src/domain';
const journal:Journal={habits:[{id:'h',name:'英語',color:'#5789E8',archived:false}],days:[]};
describe('cloud persistence failure paths',()=>{
  beforeEach(()=>vi.resetAllMocks());
  it('loads all pages rather than dropping older records',async()=>{mocks.habitList.mockResolvedValue({data:journal.habits});mocks.dayList.mockResolvedValueOnce({data:[{date:'2024-01-01',entries:[]}],nextToken:'next'}).mockResolvedValueOnce({data:[{date:'2023-12-31',entries:[]}]});expect((await loadJournal(true)).days).toHaveLength(2);expect(mocks.dayList).toHaveBeenLastCalledWith({limit:100,nextToken:'next'});});
  it('does not pretend an authorization or network failure saved data',async()=>{mocks.get.mockResolvedValue({data:{date:'2024-01-01',entries:[]}});mocks.update.mockResolvedValue({data:null,errors:[{message:'Unauthorized'}]});await expect(saveDay(true,{date:'2024-01-01',entries:[{habitId:'h',note:'メモ'}]},journal)).rejects.toThrow();expect(journal.days).toHaveLength(0);expect(mocks.create).not.toHaveBeenCalled();});
  it('does not create after a failed lookup',async()=>{mocks.get.mockResolvedValue({data:null,errors:[{message:'Unauthorized'}]});await expect(saveDay(true,{date:'2024-01-01',entries:[]},journal)).rejects.toThrow();expect(mocks.create).not.toHaveBeenCalled();});
  it('writes the whole day as one atomic request',async()=>{mocks.get.mockResolvedValue({data:null});mocks.create.mockResolvedValue({data:{date:'2024-01-01'}});const day={date:'2024-01-01',entries:[{habitId:'h',note:'学習メモ'}]};expect((await saveDay(true,day,journal)).days).toEqual([day]);expect(mocks.create).toHaveBeenCalledExactlyOnceWith(day);});
});
