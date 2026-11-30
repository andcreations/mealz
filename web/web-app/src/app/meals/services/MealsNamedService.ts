import {
  BusEvent,
  BusListener,
  OnBootstrap,
  Service,
} from '@andcreations/common';
import { HTTPWebClientService } from '@andcreations/web-common';
import { GWMealWithoutId } from '@mealz/backend-meals-gateway-api';
import {
  GWNamedMeal,
  ReadNamedMealsFromLastGWResponseV1,
  CreateNamedMealGWRequestV1,
  CreateNamedMealGWResponseV1,
  MealsNamedV1API,
  UpdateNamedMealGWRequestV1,
  ReadNamedMealByIdGWResponseV1,
  AddedNamedMealSocketMessageV1Payload,
  ADDED_NAMED_MEAL_SOCKET_MESSAGE_TOPIC_V1,
} from '@mealz/backend-meals-named-gateway-api';

import { LoadStatus } from '../../common';
import { isStringSimilar, stripDiacritics } from '../../utils';
import { logDebugEvent, logErrorEvent, logInfoEvent } from '../../event-log';
import { AuthUserService, AuthTopics } from '../../auth';
import { SocketMessage, SocketTopics } from '../../socket';
import { eventType } from '../event-log';
import { GWUpdatedAt } from '@mealz/backend-gateway-api';

@Service()
@BusListener()
export class MealsNamedService implements OnBootstrap {
  private loadStatus = LoadStatus.Loading;
  private namedMeals: (GWNamedMeal & GWUpdatedAt)[] = [];
  private pendingLoads: PendingLoad[] = [];

  public constructor(
    private readonly http: HTTPWebClientService,
    private readonly authUserService: AuthUserService,
  ) {}

  public async onBootstrap(): Promise<void> {
  // read all the ingredients in the background
    if (this.authUserService.isSignedIn()) {
      logInfoEvent(eventType('reading-all-named-meals-on-bootstrap'));
      this.readNamedMeals();
    }    
  }

  @BusEvent(AuthTopics.UserSignedIn)
  public userSignedIn(): void {
    logInfoEvent(eventType('reading-all-named-meals-on-user-sign-in'));
    this.readNamedMeals();
  }

  @BusEvent(AuthTopics.UserSignedOut)
  public userSignedOut(): void {
    logInfoEvent(eventType('clearing-named-meals-on-user-sign-out'));
    this.namedMeals = [];
  }

  @BusEvent(SocketTopics.Connected)
  public socketConnected(): void {
    logInfoEvent(eventType('reading-all-named-meals-on-socket-connect'));
    this.tryReadNamedMeals();
  }

  @SocketMessage(ADDED_NAMED_MEAL_SOCKET_MESSAGE_TOPIC_V1)
  public async addedNamedMeal(
    payload: AddedNamedMealSocketMessageV1Payload,
  ): Promise<void> {
    const { namedMeal } = await this.loadById(payload.namedMealId);
    const has = !!this.getById(namedMeal.id);
    if (has) {
      return;
    }
    this.namedMeals.push(namedMeal);
  }

  private async readNamedMeals(): Promise<void> {
    try {
      await this.doReadNamedMeals();
      this.changeLoadStatus(LoadStatus.Loaded);
      this.pendingLoads.forEach(pendingLoad => {
        pendingLoad.resolve(this.getAll());
      });
    } catch (error) {
      this.changeLoadStatus(LoadStatus.FailedToLoad);
      logErrorEvent(eventType('failed-to-read-all-named-meals'), {}, error);
      this.pendingLoads.forEach(pendingLoad => {
        pendingLoad.reject(error);
      });
    } finally {
      this.pendingLoads = [];
    }
  }

  private async tryReadNamedMeals(): Promise<void> {
    try {
      await this.doReadNamedMeals();
    } catch (error) {
      logErrorEvent(eventType('failed-to-read-all-named-meals'), {}, error);
    }
  }

  private async doReadNamedMeals(): Promise<void> {
    const readNamedMeals: (GWNamedMeal & GWUpdatedAt)[] = [];
    const startTime = Date.now();

    let lastId: string | undefined = undefined;
    const limit = 100;

    // read
    while (true) {
      const response = await this.http.get<ReadNamedMealsFromLastGWResponseV1>(
        MealsNamedV1API.url.readFromLastV1({ lastId, limit }),
      );
      const namedMeals = response.data.namedMeals;
      readNamedMeals.push(...namedMeals);

      if (namedMeals.length < limit) {
        break;
      }
      lastId = namedMeals[namedMeals.length - 1].id;
    }
    logInfoEvent(eventType('read-named-meals'), {
      count: readNamedMeals.length,
      time: Date.now() - startTime,
    });

    // keep
    this.namedMeals = readNamedMeals;
  }

  private changeLoadStatus(loadStatus: LoadStatus): void {
    this.loadStatus = loadStatus;
  }

  public async loadAll(): Promise<GWNamedMeal[]> {
    if (this.loadStatus === LoadStatus.FailedToLoad) {
      throw new Error('Failed to load named meals');
    }
    if (this.isLoaded()) {
      return this.getAll();
    }

    return new Promise<GWNamedMeal[]>((resolve, reject) => {
      this.pendingLoads.push({ resolve, reject });
    });
  }

  public isLoaded(): boolean {
    return this.loadStatus === LoadStatus.Loaded;
  }

  public getById(id: string): GWNamedMeal & GWUpdatedAt {
    return this.namedMeals.find(namedMeal => namedMeal.id === id);
  }

  public getByName(name: string): GWNamedMeal & GWUpdatedAt {
    return this.namedMeals.find(namedMeal => namedMeal.name === name);
  }

  public getAll(): (GWNamedMeal & GWUpdatedAt)[] {
    return this.namedMeals;
  }

  public hasByName(name: string): boolean {
    return this.getByName(name) !== undefined;
  }

  public search(query: string, limit?: number): (GWNamedMeal & GWUpdatedAt)[] {
    if (!this.isLoaded()) {
      logErrorEvent(eventType('named-meals-not-loaded'), {});
      return [];
    }

    const queryNormalized = stripDiacritics(query.toLowerCase());
    return this.namedMeals
      .filter(namedMeal => {
        const mealNameNormalized = stripDiacritics(
          namedMeal.name.toLowerCase(),
        );
        return (
          mealNameNormalized.includes(queryNormalized) ||
          isStringSimilar(mealNameNormalized, queryNormalized)
        );
      })
      .slice(0, limit ?? this.namedMeals.length);
  }

  public async loadById(id: string): Promise<
    { namedMeal: GWNamedMeal & GWUpdatedAt; meal: GWMealWithoutId }
  > {
    const namedMeal = this.getById(id);
    if (!namedMeal) {
      logErrorEvent(eventType('named-meal-not-found'), { id });
      throw new Error('Named meal not found');
    }
    const response = await this.http.get<ReadNamedMealByIdGWResponseV1>(
      MealsNamedV1API.url.readByIdV1({ id: namedMeal.id }),
    );
    return {
      namedMeal: response.data.namedMeal,
      meal: response.data.meal,
    };
  }

  public async save(
    id: string | undefined,
    mealName: string,
    meal: GWMealWithoutId,
  ): Promise<void> {
    const namedMeal = this.getById(id);
    if (namedMeal) {
      logDebugEvent(eventType('updating-named-meal'), {
        mealName: namedMeal.name,
        meal,
      });

      // update
      await this.http.put<
        UpdateNamedMealGWRequestV1, void
      >(
        MealsNamedV1API.url.updateV1({ id: namedMeal.id }),
        {
          mealName: namedMeal.name,
          meal,
        }
      );

      // read to refresh
      const response = await this.http.get<ReadNamedMealByIdGWResponseV1>(
        MealsNamedV1API.url.readByIdV1({ id: namedMeal.id }),
      );
      const updatedNamedMeal = response.data.namedMeal;

      // refresh
      const index = this.namedMeals.findIndex(namedMeal => namedMeal.id === id);
      this.namedMeals[index] = updatedNamedMeal;
    }
    else {
      logDebugEvent(eventType('creating-named-meal'), {
        mealName,
        meal,
      });
      // create
      const createResponse = await this.http.post<
        CreateNamedMealGWRequestV1, CreateNamedMealGWResponseV1
      >(
        MealsNamedV1API.url.createV1(),
        {
          mealName,
          meal,
        }
      );

      // read to refresh
      const readResponse = await this.http.get<ReadNamedMealByIdGWResponseV1>(
        MealsNamedV1API.url.readByIdV1({ id: createResponse.data.id }),
      );
      const createdNamedMeal = readResponse.data.namedMeal;

      // add
      this.namedMeals.push(createdNamedMeal);
    }
  }

  public async deleteById(id: string): Promise<void> {
    const namedMeal = this.getById(id);
    if (!namedMeal) {
      logErrorEvent(eventType('named-meal-not-found'), { id });
      throw new Error('Named meal not found');
    }
    logDebugEvent(eventType('deleting-named-meal'), { id });
    await this.http.delete<void>(
      MealsNamedV1API.url.deleteV1({ id }),
    );
    const index = this.namedMeals.findIndex(namedMeal => namedMeal.id === id);
    this.namedMeals.splice(index, 1);
  }
}

interface PendingLoad {
  resolve: (value: GWNamedMeal[]) => void;
  reject: (reason?: any) => void;
}
