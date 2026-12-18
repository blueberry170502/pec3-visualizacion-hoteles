import pandas as pd, numpy as np
from scipy import stats
d=pd.read_csv('../data/hotel_bookings.csv')
print(d.shape, d.isna().sum()[d.isna().sum()>0].to_dict())
x=d[d.adults<5].copy(); x['children']=x.children.fillna(0)
x=x[(x.children<5)&(x.babies<5)]; x=x[(x.adr>0)&(x.adr<1000)]
x=x[((x.stays_in_week_nights+x.stays_in_weekend_nights)>0)&((x.adults+x.children+x.babies)>0)]
x.loc[x.country=='CN','country']='CHN'; x.loc[x.country=='TMP','country']='TLS'
print('clean',len(x), 'cancel', x.is_canceled.mean())
print(x.groupby('hotel').is_canceled.agg(['mean','size']))
def rate(c): 
    g=x.groupby(c).is_canceled.agg(['mean','size']); return g.sort_values('size',ascending=False)
for c in ['deposit_type','market_segment','distribution_channel','customer_type','is_repeated_guest','total_of_special_requests','required_car_parking_spaces','arrival_date_year','arrival_date_month','meal','reservation_status']:
    print(rate(c).head(10))
x['lt']=pd.cut(x.lead_time,[-1,7,30,90,180,365,1000],labels=['0-7','8-30','31-90','91-180','181-365','>365'])
print(rate('lt').sort_index())
x['local']=np.where(x.country=='PRT','PRT','INT')
print(x.groupby(['local','hotel']).is_canceled.agg(['mean','size']))
print(pd.crosstab(x.deposit_type,[x.local],values=x.is_canceled,aggfunc='size'))
nr=x[x.deposit_type=='Non Refund']
print(nr.country.value_counts().head(5), nr.market_segment.value_counts(), nr.hotel.value_counts(), nr.lead_time.median(), nr.reservation_status.value_counts())
print('room change', x.assign(ch=x.reserved_room_type!=x.assigned_room_type).groupby('ch').is_canceled.agg(['mean','size']))
print('prev cancel', x.assign(p=x.previous_cancellations>0).groupby('p').is_canceled.agg(['mean','size']))
print('lead time median by cancel', x.groupby('is_canceled').lead_time.median())
print(stats.mannwhitneyu(x.lead_time[x.is_canceled==1],x.lead_time[x.is_canceled==0]))
print(x.groupby(['hotel','arrival_date_month']).adr.median().unstack(0))
x['nights']=x.stays_in_week_nights+x.stays_in_weekend_nights
x['rev']=x.adr*x.nights
print('rev canceled share', x.loc[x.is_canceled==1,'rev'].sum()/x.rev.sum(), x.loc[x.is_canceled==1,'rev'].sum())
print(x.reservation_status.value_counts())
# lead time & deposit within no deposit
nd=x[x.deposit_type=='No Deposit']
print(nd.groupby('lt').is_canceled.mean())
print('dup rows', d.duplicated().sum())
