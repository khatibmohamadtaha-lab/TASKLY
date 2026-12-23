package com.khatibgroup.taskflow;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(TasklyUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
