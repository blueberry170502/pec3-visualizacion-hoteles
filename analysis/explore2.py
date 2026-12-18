import pandas as pd, numpy as np
import statsmodels.formula.api as smf
from scipy import stats
d=pd.read_csv('../data/hotel_bookings.csv')
x=d[d.adults<5].copy(); x['children']=x.children.fillna(0)
x=x[(x.children<5)&(x.babies<5)]; x=x[(x.adr>0)&(x.adr<1000)]
x=x[((x.stays_in_week_nights+x.stays_in_weekend_nights)>0)&((x.adults+x.children+x.babies)>0)]
x['local']=np.where(x.country=='PRT','PRT','INT')
x['nr']=(x.deposit_type=='Non Refund').astype(int)
print('PRT w/o NR', x[x.nr==0].groupby('local').is_canceled.agg(['mean','size']))
dd=x.drop_duplicates(subset=[c for c in d.columns])
print('dedup n',len(dd),'cancel',dd.is_canceled.mean()); 
print('dedup NR', dd.groupby('deposit_type').is_canceled.agg(['mean','size']))
print('dup share in NR', 1-len(dd[dd.nr==1])/len(x[x.nr==1]))
x['arr']=pd.to_datetime(x.arrival_date_year.astype(str)+'-'+x.arrival_date_month+'-'+x.arrival_date_day_of_month.astype(str),format='%Y-%B-%d')
x['rsd']=pd.to_datetime(x.reservation_status_date)
c=x[x.is_canceled==1].copy(); c['days_before']=(c.arr-c.rsd).dt.days
print('cancel days before arrival quantiles', c.days_before.quantile([.1,.25,.5,.75,.9]).to_dict())
print(c.groupby('nr').days_before.median())
c['share_of_lead']=c.days_before/c.lead_time.replace(0,np.nan)
print('cancel within 7 days of arrival share', (c.days_before<=7).mean(), (c.days_before<=30).mean())
# NR booking date: when created
x['book']=x.arr-pd.to_timedelta(x.lead_time,unit='D')
nr=x[x.nr==1]
print('NR distinct booking dates',nr.book.nunique(),'top', nr.groupby(['book','arr']).size().sort_values(ascending=False).head(5))
print('NR cancellation dates concentration', nr.rsd.value_counts().head(5), nr.rsd.nunique())
print('NR agent', nr.agent.value_counts().head(5))
# logistic
x['lt100']=x.lead_time/100
x['sr']=(x.total_of_special_requests>0).astype(int)
x['seg']=x.market_segment.replace({'Aviation':'Corporate','Complementary':'Direct','Undefined':'Direct'})
m=smf.logit('is_canceled ~ lt100 + C(hotel) + C(local) + nr + C(seg, Treatment("Direct")) + sr + is_repeated_guest + C(customer_type)',data=x).fit(disp=0)
print(np.exp(m.params).round(2)); print(m.prsquared)
m2=smf.logit('is_canceled ~ lt100 + C(hotel) + C(local) + C(seg, Treatment("Direct")) + sr + is_repeated_guest + C(customer_type)',data=x[x.nr==0]).fit(disp=0)
print('without NR', np.exp(m2.params).round(2)); print(m2.prsquared)
# special requests within lead bucket
x['lt']=pd.cut(x.lead_time,[-1,7,30,90,180,365,1000],labels=['0-7','8-30','31-90','91-180','181-365','>365'])
print(x[x.nr==0].pivot_table(index='lt',columns='sr',values='is_canceled',aggfunc='mean'))
print(x[x.nr==0].pivot_table(index='lt',columns='seg',values='is_canceled',aggfunc='mean'))
print(x[x.nr==0].pivot_table(index='lt',columns='hotel',values='is_canceled',aggfunc=['mean','size']))
# special requests: can be added after booking? check SR for canceled vs lead
print('SR by channel', x.groupby('seg').sr.mean())
x['ym']=x.arr.dt.to_period('M')
print(x.groupby(['ym']).is_canceled.mean().round(3).to_dict())
