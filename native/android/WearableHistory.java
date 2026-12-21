package cloud.pogeun.app;

import android.content.Context;
import android.content.pm.PackageManager;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.HeartRateRecord;
import android.health.connect.datatypes.OxygenSaturationRecord;
import android.health.connect.datatypes.Record;
import android.health.connect.datatypes.SleepSessionRecord;
import android.os.OutcomeReceiver;
import java.time.Instant;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Executor;
import java.util.function.Consumer;

/** Android API 34+. Foreground only. The host requests each selected read permission first.
 * Never request background or write permissions. Do not store samples in the member journal. */
public final class WearableHistory {
    public static final String SLEEP="android.permission.health.READ_SLEEP";
    public static final String PULSE="android.permission.health.READ_HEART_RATE";
    public static final String OXYGEN="android.permission.health.READ_OXYGEN_SATURATION";
    private final Context context;
    private final HealthConnectManager manager;
    private final Executor executor;
    public WearableHistory(Context app,Executor executor) {
        context=app.getApplicationContext();
        manager=context.getSystemService(HealthConnectManager.class);
        this.executor=executor;
    }
    public void sleep(Consumer<List<SleepSessionRecord>> done,Runnable unavailable) {
        read(SLEEP,SleepSessionRecord.class,done,unavailable);
    }
    public void pulse(Consumer<List<HeartRateRecord>> done,Runnable unavailable) {
        read(PULSE,HeartRateRecord.class,done,unavailable);
    }
    public void oxygen(Consumer<List<OxygenSaturationRecord>> done,Runnable unavailable) {
        read(OXYGEN,OxygenSaturationRecord.class,done,unavailable);
    }
    private <T extends Record> void read(String permission,Class<T> type,Consumer<List<T>> done,Runnable unavailable) {
        if(manager==null || context.checkSelfPermission(permission)!=PackageManager.PERMISSION_GRANTED) {
            unavailable.run();return;
        }
        Instant end=Instant.now();
        TimeInstantRangeFilter window=new TimeInstantRangeFilter.Builder()
            .setStartTime(end.minus(Duration.ofHours(24))).setEndTime(end).build();
        page(type,permission,window,-1,new ArrayList<>(),done,unavailable);
    }
    private <T extends Record> void page(Class<T> type,String permission,TimeInstantRangeFilter window,long cursor,
       List<T> results,Consumer<List<T>> done,Runnable unavailable) {
        ReadRecordsRequestUsingFilters.Builder<T> builder=new ReadRecordsRequestUsingFilters.Builder<>(type)
            .setTimeRangeFilter(window).setPageSize(500);
        if(cursor!=-1)builder.setPageToken(cursor);
        try {
            manager.readRecords(builder.build(),executor,new OutcomeReceiver<ReadRecordsResponse<T>,HealthConnectException>(){
                public void onError(HealthConnectException error){unavailable.run();}
                public void onResult(ReadRecordsResponse<T> response) {
                    if(context.checkSelfPermission(permission)!=PackageManager.PERMISSION_GRANTED){unavailable.run();return;}
                    results.addAll(response.getRecords());
                    long next=response.getNextPageToken();
                    if(next==-1)done.accept(Collections.unmodifiableList(results));
                    else if(next==cursor || results.size()>=50000)unavailable.run();
                    else page(type,permission,window,next,results,done,unavailable);
                }
            });
        } catch(RuntimeException error){unavailable.run();}
    }
}
