// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as si from "systeminformation";
import type { Disposable } from "vscode";
import { EventEmitter } from "vscode";

const UPDATE_INTERVAL_MS = 1000;

export class Battery implements Disposable {
  private readonly updateTimeout: NodeJS.Timeout | undefined;
  private readonly onChangeACEmitter = new EventEmitter<boolean>();
  private readonly onChangeLevelEmitter = new EventEmitter<number>();
  private acConnected = true;
  private level = 100;
  private readonly batteryStatsPromise = si.battery();

  constructor() {
    this.updateTimeout = setInterval(() => {
      void this.update();
    }, UPDATE_INTERVAL_MS);
  }

  dispose() {
    if (this.updateTimeout) {
      clearInterval(this.updateTimeout);
    }
  }

  private async update() {
    const batteries = await this.batteryStatsPromise;
    // バッテリーがない環境では空配列になり得るため at() で取得する。
    const battery = batteries.at(0);
    const level = battery?.percent ?? 100;
    const isACConnected = !battery || battery.acConnected || level === 100;

    if (isACConnected !== this.acConnected) {
      this.acConnected = isACConnected;
      this.onChangeACEmitter.fire(isACConnected);
    }

    if (level !== this.level) {
      this.level = level;
      this.onChangeLevelEmitter.fire(level);
    }
  }

  public getLevel(): number {
    return this.level;
  }

  public isACConnected(): boolean {
    return false;
    return this.acConnected;
  }

  public readonly onChangeLevel = this.onChangeLevelEmitter.event;
  public readonly onChangeAC = this.onChangeACEmitter.event;
}
